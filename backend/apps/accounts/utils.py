import hashlib
import hmac
import secrets

from django.core.cache import cache
from django.db import transaction


def generate_email_verification_token(user, email=None):
    """Bind proof to a destination and the current account security version."""
    token = secrets.token_urlsafe(32)
    cache.set(f"email_verify_{user.pk}", {
        "token_hash": _token_digest(token),
        "email": (email or user.email).strip().lower(),
        "auth_version": user.auth_version,
    }, timeout=3600)
    return token


def pending_email_for_token(user, token):
    pending = cache.get(f"email_verify_{user.pk}")
    if not isinstance(pending, dict) or pending.get("auth_version") != user.auth_version:
        return None
    digest = _token_digest(token)
    if not hmac.compare_digest(pending.get("token_hash", ""), digest):
        return None
    return pending.get("email")


def verify_email_token(user, token):
    return bool(pending_email_for_token(user, token))


def _token_digest(token):
    return hashlib.sha256(str(token).encode()).hexdigest()


def clear_email_verification_token(user, token=None):
    """Delete the pending proof; with ``token``, only while it is still that proof.

    EmailVerifyRequestView writes proofs while it holds the user-row lock, so the
    conditional delete takes the same lock: a newer request cannot record its proof
    between the comparison and the delete, and a failed older delivery never removes it.
    """
    key = f"email_verify_{user.pk}"
    if token is None:
        cache.delete(key)
        return
    digest = _token_digest(token)
    with transaction.atomic():
        type(user)._base_manager.select_for_update(no_key=True).filter(pk=user.pk).values_list("pk", flat=True).first()
        pending = cache.get(key)
        if isinstance(pending, dict) and hmac.compare_digest(pending.get("token_hash", ""), digest):
            cache.delete(key)
