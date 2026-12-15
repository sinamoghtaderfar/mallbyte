"""Keyed hashing for email one-time passwords.

Six-digit codes have about 20 bits of entropy, so an unkeyed or slow
password hash permits offline guessing from a database copy. The HMAC binds
the code to the normalized email, and verification uses compare_digest.
Email and other row metadata remain visible. A configured OTP_HASH_KEY takes
precedence over the domain-separated SECRET_KEY fallback. Changing the
effective key invalidates outstanding codes.
"""

import hashlib
import hmac

from django.conf import settings

OTP_HASH_VERSION = "v1"


def _otp_hash_key():
    configured = getattr(settings, "OTP_HASH_KEY", "")
    if configured:
        return configured.encode("utf-8")
    return hmac.new(settings.SECRET_KEY.encode("utf-8"), b"mallbyte-otp-hash-v1", hashlib.sha256).digest()


def hash_otp_code(email, code):
    """Return the stored representation of ``code`` bound to ``email``."""
    message = f"{(email or '').strip().lower()}\0{code}".encode()
    digest = hmac.new(_otp_hash_key(), message, hashlib.sha256).hexdigest()
    return f"{OTP_HASH_VERSION}${digest}"


def otp_code_matches(stored_hash, email, code):
    if not stored_hash or not isinstance(code, str):
        return False
    return hmac.compare_digest(stored_hash, hash_otp_code(email, code))
