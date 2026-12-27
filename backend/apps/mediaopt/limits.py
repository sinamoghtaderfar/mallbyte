"""How many files one account may upload, and how many images one product may have.

Off unless UPLOAD_LIMITS_ENABLED is set. The rules are described in docs/media-optimization.md.
"""
import math
import time

from django.conf import settings
from django.core.cache import cache
from django.utils.translation import ngettext
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.parsers import FormParser, JSONParser
from rest_framework.throttling import BaseThrottle

MINUTE, HOUR = 60, 3600
SLICES = 12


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

    def used(self):
        """Files per slice. The next slice belongs to requests that overtook this one at the edge between two."""
        keys = {self.key(number): number for number in range(self.current - SLICES, self.current + 2)}
        return {keys[key]: files for key, files in cache.get_many(keys).items()}

    def add(self, files):
        """Count the files and say whether they fit."""
        cache.add(self.key(self.current), 0, timeout=self.seconds + self.width)
        # Count first, then look. The new value contains every request that counted before this one,
        # so parallel requests cannot pass the limit together.
        total = cache.incr(self.key(self.current), files)
        return total + sum(count for number, count in self.used().items() if number != self.current) <= self.limit

    def take_back(self, files):
        cache.decr(self.key(self.current), files)

    def wait(self, files):
        """Seconds until this many files fit."""
        used, seconds = self.used(), 0
        over = sum(used.values()) + files - self.limit
        for number in sorted(used):
            if over <= 0:
                break
            over -= used[number]
            seconds = (number + SLICES + 1) * self.width - self.now
        return seconds


def count_files(scope, account, files, periods):
    """Count the files for the account in every period, or raise and count them in none."""
    now = time.time()
    windows = [Window(f"{scope}:{account}", seconds, limit, now) for seconds, limit in periods]
    for position, window in enumerate(windows, 1):
        if not window.add(files):
            for counted in windows[:position]:
                counted.take_back(files)
            raise UploadLimitReached(max(1, *(math.ceil(each.wait(files)) for each in windows)))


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
