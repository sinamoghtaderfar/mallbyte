"""Replace plaintext OTP codes with keyed hashes.

Existing rows are hashed in place so a code that is still valid during the
deployment keeps working; the plaintext column is then dropped in the same
transaction. The hashing below is frozen here on purpose: it must keep
matching ``apps.accounts.otp_security`` version ``v1``.
"""

import hashlib
import hmac

from django.conf import settings
from django.db import migrations, models


def _key():
    configured = getattr(settings, "OTP_HASH_KEY", "")
    if configured:
        return configured.encode("utf-8")
    return hmac.new(settings.SECRET_KEY.encode("utf-8"), b"mallbyte-otp-hash-v1", hashlib.sha256).digest()


def hash_existing_codes(apps, schema_editor):
    OTP = apps.get_model("accounts", "OTP")
    key = _key()
    db = schema_editor.connection.alias
    for otp in OTP.objects.using(db).exclude(code="").only("pk", "email", "code").iterator():
        message = f"{(otp.email or '').strip().lower()}\0{otp.code}".encode()
        digest = hmac.new(key, message, hashlib.sha256).hexdigest()
        OTP.objects.using(db).filter(pk=otp.pk).update(code_hash=f"v1${digest}", code="")


def retire_unused_codes(apps, schema_editor):
    # Plaintext cannot be recovered on rollback; outstanding codes are retired.
    OTP = apps.get_model("accounts", "OTP")
    OTP.objects.using(schema_editor.connection.alias).filter(is_used=False).update(is_used=True)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0025_localized_messages"),
    ]

    operations = [
        migrations.AddField(
            model_name="otp",
            name="code_hash",
            field=models.CharField(default="", editable=False, max_length=80, verbose_name="Verification Code Hash"),
        ),
        # Gives the column a default so a rollback can re-add it to existing rows.
        migrations.AlterField(
            model_name="otp",
            name="code",
            field=models.CharField(blank=True, default="", max_length=6, verbose_name="Verification Code"),
        ),
        migrations.RunPython(hash_existing_codes, retire_unused_codes),
        migrations.RemoveField(model_name="otp", name="code"),
    ]
