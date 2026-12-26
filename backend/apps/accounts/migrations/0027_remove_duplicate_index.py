from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("accounts", "0026_otp_code_hash")]

    operations = [
        RemoveIndexConcurrently(model_name="seller", name="accounts_se_store_s_b1b1f3_idx"),
    ]
