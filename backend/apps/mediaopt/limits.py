"""How many files one account may upload, and how many images one product may have.

Off unless UPLOAD_LIMITS_ENABLED is set. The rules are described in docs/media-optimization.md.
"""
import math
import threading
import time

from django.conf import settings
from django.core.cache import cache, caches
from django.core.cache.backends.locmem import LocMemCache
from django.utils.translation import ngettext
from django_redis import get_redis_connection
from redis.exceptions import WatchError
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.parsers import FormParser, JSONParser
from rest_framework.throttling import BaseThrottle

MINUTE, HOUR = 60, 3600
SLICES = 12
MAX_ATTEMPTS = 8
_local_lock = threading.Lock()


class UploadLimitReached(Throttled):
    """Names minutes: the wait can be an hour, and a browser on another origin cannot read Retry-After."""

    def __init__(self, seconds):
        minutes = math.ceil(seconds / 60)
        super().__init__(detail=ngettext(
            "Upload limit reached. Try again in %(minutes)d minute.",
            "Upload limit reached. Try again in %(minutes)d minutes.",
            minutes,
        ) % {"minutes": minutes})
        self.wait = seconds


class Window:
    """The files that one account uploaded in the last minute or hour.

    They are counted in slices. So there is no moment at which a whole new limit begins, and an upload
    counts for the period and at most one slice longer.
    """

    def __init__(self, name, seconds, limit, now):
        self.name, self.seconds, self.limit, self.now = name, seconds, limit, now
        self.width = seconds // SLICES
        self.current = int(now // self.width)

    def key(self, number):
        return f"upload_limit:{self.name}:{self.seconds}:{number}"

    def slices(self):
        # Include the next slice for callers that met at a boundary.
        return range(self.current + 1, self.current - SLICES - 1, -1)

    def wait(self, files, counts):
        """The newest slice we must allow to expire before this upload fits."""
        for number in self.slices():
            files += counts.get(self.key(number), 0)
            if files > self.limit:
                return math.ceil((number + SLICES + 1) * self.width - self.now)
        return 0


def _now(client):
    if client is None:
        return time.time()
    seconds, micros = client.time()
    return seconds + micros / 1_000_000


def _reserve(windows, files, pipe=None):
    """Decide against one snapshot. No other request can observe a provisional charge."""
    keys = [window.key(number) for window in windows for number in window.slices()]
    options = {}
    if pipe is not None:
        pipe.watch(*(cache.make_key(key) for key in keys))
        options["client"] = pipe
    counts = cache.get_many(keys, **options)
    if wait := max(window.wait(files, counts) for window in windows):
        raise UploadLimitReached(wait)
    if pipe is not None:
        pipe.multi()
    for window in windows:
        key = window.key(window.current)
        cache.set(key, counts.get(key, 0) + files, timeout=window.seconds + window.width, **options)


def count_files(scope, account, files, periods):
    """Charge all periods together. Redis supplies the same clock to every web worker."""
    def windows(now):
        return [Window(f"{scope}:{account}", seconds, limit, now) for seconds, limit in periods]

    if isinstance(caches["default"], LocMemCache):
        # Development only. Never fall back to a process-local counter on Redis failure.
        with _local_lock:
            return _reserve(windows(_now(None)), files)

    client = get_redis_connection()
    for attempt in range(MAX_ATTEMPTS):
        try:
            with client.pipeline() as pipe:
                _reserve(windows(_now(client)), files, pipe)
                pipe.execute()
                return
        except WatchError as error:
            # A write conflict aborted EXEC. A wrapped connection error may
            # instead mean the reply was lost after the charge was committed.
            if error.__cause__ or error.__context__ or attempt == MAX_ATTEMPTS - 1:
                raise


class UploadThrottle(BaseThrottle):
    """Counts files, not requests, for the signed-in account. Every view without throttles of its own uses this class."""

    scope = "image"
    limits = ((MINUTE, "UPLOAD_IMAGES_PER_MINUTE"), (HOUR, "UPLOAD_IMAGES_PER_HOUR"))

    def allow_request(self, request, view):
        if not settings.UPLOAD_LIMITS_ENABLED or not request.user.is_authenticated:
            return True
        # Ask which parser will read the body. A check of the media type would miss "multipart/*", which is accepted too.
        parser = request.negotiator.select_parser(request, request.parsers)
        if parser is None or isinstance(parser, (JSONParser, FormParser)):
            return True
        files = sum(len(group) for _name, group in request.FILES.lists())
        periods = [(seconds, getattr(settings, name)) for seconds, name in self.limits]
        most = min(limit for _seconds, limit in periods)
        if files > most:
            raise ValidationError({"detail": ngettext(
                "One request can contain at most %(limit)d file.",
                "One request can contain at most %(limit)d files.",
                most,
            ) % {"limit": most}})
        if files:
            count_files(self.scope, request.user.pk, files, periods)
        return True


class AttachmentThrottle(UploadThrottle):
    scope = "attachment"
    limits = ((HOUR, "UPLOAD_ATTACHMENTS_PER_HOUR"),)


class ImportThrottle(UploadThrottle):
    scope = "import"
    limits = ((HOUR, "UPLOAD_IMPORTS_PER_HOUR"),)


def too_many_images(count):
    """The message for a product that would have this many images, or None if that is allowed."""
    limit = settings.UPLOAD_IMAGES_PER_PRODUCT
    if not settings.UPLOAD_LIMITS_ENABLED or count <= limit:
        return None
    return ngettext(
        "A product can have at most %(limit)d image.",
        "A product can have at most %(limit)d images.",
        limit,
    ) % {"limit": limit}
