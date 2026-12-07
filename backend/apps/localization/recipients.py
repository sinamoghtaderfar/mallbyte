"""Which language a person is written to in email and notifications."""

from __future__ import annotations

from .content import active_language
from .languages import normalize_language


def recipient_language(user=None, *, email: str | None = None) -> str:
    """The account's saved language, else the active (request) language, else English.

    The active language is the language of the request that caused the message,
    so a guest who asks for a sign-in code on /fa receives it in Persian. Outside
    a request (Celery, management commands) it is English. Location is never used.
    """
    if user is None and email:
        from django.contrib.auth import get_user_model

        user = get_user_model().objects.filter(email=email.strip().lower()).only("preferred_language").first()
    return normalize_language(getattr(user, "preferred_language", None)) or active_language()


def interactive_language(request, *, user=None, email: str | None = None) -> str:
    """Language of an email the person asked for just now (sign-in code, verification link).

    The page they are using wins: its locale arrives as ``?lang=`` or ``Accept-Language``.
    Without one, the account's saved language applies, then English.
    """
    if getattr(request, "language_source", "default") in ("parameter", "header"):
        return normalize_language(getattr(request, "LANGUAGE_CODE", None)) or active_language()
    return recipient_language(user, email=email)
