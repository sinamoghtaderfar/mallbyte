"""Request language resolution for the API and the Django admin.

Resolution order (documented in docs/i18n/README.md):

1. ``lang`` query parameter on ``/api/`` requests, for clients that need a
   specific language regardless of their headers (for example translation
   management screens);
2. ``Accept-Language``: the web app always sends the locale of the current
   route here, so the API answers in the language the person is reading;
3. the signed-in account's saved ``preferred_language`` (session users here,
   bearer-token users once DRF authenticates them; see ``apply_account_language``);
4. English.

Only validated codes from ``SUPPORTED_LANGUAGES`` are ever activated, so the
value can safely feed gettext, cache keys and response headers.
"""

from __future__ import annotations

from django.utils import translation
from django.utils.cache import patch_vary_headers

from .languages import DEFAULT_LANGUAGE, normalize_language, parse_accept_language

LANGUAGE_PARAMETER = "lang"


def resolve_request_language(request) -> tuple[str, str]:
    """Returns ``(language, source)`` where source is parameter, header, account or default."""
    if request.path_info.startswith("/api/"):
        explicit = normalize_language(request.GET.get(LANGUAGE_PARAMETER))
        if explicit:
            return explicit, "parameter"
    accepted = parse_accept_language(request.META.get("HTTP_ACCEPT_LANGUAGE"))
    if accepted:
        return accepted[0], "header"
    user = getattr(request, "user", None)
    preferred = normalize_language(getattr(user, "preferred_language", None)) if getattr(user, "is_authenticated", False) else None
    if preferred:
        return preferred, "account"
    return DEFAULT_LANGUAGE, "default"


def apply_account_language(request, user) -> None:
    """Uses the account language when nothing more specific was sent.

    Called after token authentication, which happens inside the DRF view and
    therefore after this middleware has resolved the request language.
    """
    django_request = getattr(request, "_request", request)
    if getattr(django_request, "language_source", None) != "default":
        return
    preferred = normalize_language(getattr(user, "preferred_language", None))
    if not preferred:
        return
    django_request.LANGUAGE_CODE = preferred
    django_request.language_source = "account"
    translation.activate(preferred)


class RequestLanguageMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        language, source = resolve_request_language(request)
        request.LANGUAGE_CODE = language
        request.language_source = source
        translation.activate(language)
        try:
            response = self.get_response(request)
            if not response.has_header("Content-Language"):
                response["Content-Language"] = getattr(request, "LANGUAGE_CODE", language)
            patch_vary_headers(response, ("Accept-Language",))
            return response
        finally:
            translation.deactivate()
