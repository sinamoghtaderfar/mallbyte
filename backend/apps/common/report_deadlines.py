"""Bound synchronous PostgreSQL reports after DRF authentication and permissions."""

from functools import wraps
from tempfile import SpooledTemporaryFile
from time import monotonic
from wsgiref.util import FileWrapper

from django.conf import settings
from django.db import DatabaseError, connection, transaction
from django.utils.translation import gettext as _
from rest_framework.response import Response


class ReportTimeout(Exception):
    pass


def _remaining(deadline):
    remaining = int((deadline - monotonic()) * 1000)
    if remaining <= 0:
        raise ReportTimeout
    return remaining


def _reserve_slot(account):
    # Transaction-scoped advisory locks. Never queue another web worker on the
    # report pool. PostgreSQL releases them on commit, rollback or a lost session.
    # One statement takes both, and CASE keeps their order: first the account, so
    # that the requests of one page cannot take the slots of everybody else, then
    # a slot. Without an account only the slot counts.
    key = None if account is None else f"report-account:{account}"
    with connection.cursor() as cursor:
        for slot in range(settings.REPORT_SLOTS):
            cursor.execute(
                "SELECT CASE WHEN coalesce(pg_try_advisory_xact_lock(hashtextextended(%s, 0)), true)"
                " THEN pg_try_advisory_xact_lock(%s, %s) ELSE false END",
                [key, 0x4D425250, slot],
            )
            if cursor.fetchone()[0]:
                return True
    return False


def _run(handler, deadline):
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT name, setting::integer FROM pg_settings "
            "WHERE name IN ('statement_timeout', 'lock_timeout')"
        )
        previous = dict(cursor.fetchall())

        def limits(statement, lock):
            # A separate native cursor keeps SET LOCAL out of this wrapper and
            # never executes on a named, server-side result cursor.
            with connection.connection.cursor() as control:
                control.execute(
                    "SELECT set_config('statement_timeout', %s, true), set_config('lock_timeout', %s, true)",
                    [str(statement), str(lock)],
                )

        def renew():
            ms = _remaining(deadline)
            limits(min(ms, previous["statement_timeout"] or ms),
                   min(ms, settings.REPORT_LOCK_MS, previous["lock_timeout"] or ms))

        def bound(execute, sql, params, many, context):
            # Leave Django free to unwind an aborted savepoint.
            if isinstance(sql, str) and sql.lstrip()[:10].upper().startswith(("ROLLBACK", "RELEASE", "SAVEPOINT")):
                return execute(sql, params, many, context)
            renew()
            return execute(sql, params, many, context)

        left = _remaining(deadline)

        def checkpoint():
            # Native cursor fetches bypass the Django execution wrapper.
            # Check every row and refresh the SQL limits about once a second.
            nonlocal left
            if left - _remaining(deadline) >= 1000:
                renew()
                left = _remaining(deadline)

        with connection.execute_wrapper(bound):
            response = handler(checkpoint)
            if response.streaming:
                _stage_csv(response, checkpoint)
            _remaining(deadline)
        # A caller such as the bearer middleware may own the outer transaction.
        limits(previous["statement_timeout"], previous["lock_timeout"])
        return response


def _stage_csv(response, checkpoint):
    # The DB iterator must finish before sending status 200. Keep at most
    # 1 MiB in memory, then use an anonymous temporary file for this response.
    output = SpooledTemporaryFile(max_size=1024 * 1024)
    try:
        for chunk in response.streaming_content:
            output.write(chunk)
            checkpoint()
        # A download that breaks off is shorter than announced.
        response["Content-Length"] = output.tell()
        output.seek(0)
        response.streaming_content = FileWrapper(output, blksize=65536)
    except BaseException:
        # Close the query while its savepoint exists. response.close() would
        # do that too, but it also ends the request and its connection.
        for close in response._resource_closers:
            close()
        output.close()
        raise


def bounded_report(*, export=False, pass_checkpoint=False):
    """Wrap a report GET only. Do not retry reads or interrupt financial writes."""
    def decorate(handler):
        @wraps(handler)
        def run(view, request, *args, **kwargs):
            if connection.vendor != "postgresql":
                return handler(view, request, *args, **kwargs)
            budget = settings.REPORT_EXPORT_MS if export else settings.REPORT_READ_MS
            deadline = monotonic() + budget / 1000

            def invoke(checkpoint):
                if pass_checkpoint:
                    kwargs["checkpoint"] = checkpoint
                return handler(view, request, *args, **kwargs)

            try:
                with transaction.atomic():
                    account = getattr(getattr(request, "user", None), "pk", None)
                    if getattr(view, "reserve_report_slot", True) and not _reserve_slot(account):
                        detail = _("The server is still working on other reports. Please try again in a few seconds.")
                        return Response({"code": "report_busy", "detail": detail}, status=503, headers={"Retry-After": "5"})
                    return _run(invoke, deadline)
            except DatabaseError as exc:
                cause = exc.__cause__
                if (getattr(cause, "pgcode", None) or getattr(cause, "sqlstate", None)) not in {"57014", "55P03"}:
                    raise
            except ReportTimeout:
                pass
            return Response({"code": "report_timeout", "detail": _("Report deadline exceeded.")}, status=503)
        return run
    return decorate
