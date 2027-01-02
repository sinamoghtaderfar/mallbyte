"""Pure checks shared by the rendered Compose preflight and Django startup."""
from urllib.parse import parse_qs, urlsplit

AUDIT_LIMITS = {
    "FINANCIAL_AUDIT_MAX_ATTEMPTS": (4, 1, 10),
    "FINANCIAL_AUDIT_LEASE_SECONDS": (1800, 60, 86400),
}


def audit_settings(env):
    values = {}
    for key, (default, low, high) in AUDIT_LIMITS.items():
        raw = str(env.get(key, default)).strip()
        if not (raw.isascii() and raw.isdecimal() and len(raw) <= 5 and low <= int(raw) <= high):
            raise ValueError(f"{key} must be an integer between {low} and {high}")
        values[key] = int(raw)
    return values


def validate_redis(*urls):
    """Compare logical stores, ignoring credentials and transport security."""
    seen = set()
    for value in urls:
        if not value:
            continue
        try:
            url = urlsplit(value)
            database = url.path.removeprefix("/") or "0"
            # Clients differ in whether a query-string database overrides the path.
            if (url.scheme not in {"redis", "rediss"} or not url.hostname or
                    "db" in parse_qs(url.query, keep_blank_values=True) or
                    not database.isascii() or not database.isdecimal()):
                raise ValueError
            identity = (url.hostname.rstrip(".").lower(), url.port or 6379, int(database))
        except ValueError:
            raise ValueError("Invalid Redis endpoint. Use a numeric database path.") from None
        if identity in seen:
            raise ValueError("Redis broker, cache and result databases must be distinct.")
        seen.add(identity)
