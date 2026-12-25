import os

from django.core.exceptions import ImproperlyConfigured


def configure_jit(database):
    """Set JIT on each PostgreSQL session, leaving other libpq options intact."""
    if database["ENGINE"] != "django.db.backends.postgresql":
        return
    policy = os.getenv("DB_JIT", "off")
    if policy == "default":
        return
    if policy not in {"on", "off"}:
        raise ImproperlyConfigured("DB_JIT must be off, on or default.")

    # An explicit libpq options string replaces PGOPTIONS, so carry it forward.
    options = database.setdefault("OPTIONS", {})
    previous = options.get("options", os.getenv("PGOPTIONS", ""))
    options["options"] = f"{previous} -c jit={policy}".strip()
