"""Media configuration shared by the standalone host preflight and Django."""

FLAGS = ("MEDIA_OPTIMIZATION_ENABLED", "MEDIA_AUTO_BACKFILL_ENABLED")
LIMITS = {
    "MEDIA_BACKFILL_BATCH_SIZE": (20, 1, 100),
    "MEDIA_BACKFILL_INTERVAL_SECONDS": (60, 10, 86400),
    "MEDIA_BACKFILL_MAX_PENDING_JOBS": (50, 1, 500),
}
# Apart from the media policy, which a running container and the host compare during boot.
UPLOAD_FLAGS = ("UPLOAD_LIMITS_ENABLED",)
UPLOAD_LIMITS = {
    "UPLOAD_IMAGES_PER_HOUR": (200, 1, 10000),
    "UPLOAD_IMAGES_PER_MINUTE": (20, 1, 1000),
    "UPLOAD_IMAGES_PER_PRODUCT": (12, 1, 100),
    "UPLOAD_ATTACHMENTS_PER_HOUR": (30, 1, 1000),
    "UPLOAD_IMPORTS_PER_HOUR": (6, 1, 100),
}


def media_settings(env):
    return _read(env, FLAGS, LIMITS)


def upload_settings(env):
    return _read(env, UPLOAD_FLAGS, UPLOAD_LIMITS)


def _read(env, flags, limits):
    values = {}
    for key in flags:
        raw = str(env.get(key, "false")).strip().lower()
        if raw not in {"true", "1", "yes", "on", "false", "0", "no", "off"}:
            raise ValueError(f"{key} must be a boolean")
        values[key] = raw in {"true", "1", "yes", "on"}
    for key, (default, low, high) in limits.items():
        raw = str(env.get(key, default)).strip()
        if not raw.isascii() or not raw.isdecimal() or len(raw) > 5 or not low <= int(raw) <= high:
            raise ValueError(f"{key} must be an integer between {low} and {high}")
        values[key] = int(raw)
    return values
