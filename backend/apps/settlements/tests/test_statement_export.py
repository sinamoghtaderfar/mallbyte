"""The seller statement CSV reads its rows inside the handler, so it has to watch the export deadline itself."""
from contextlib import closing
from datetime import UTC, datetime
from tempfile import SpooledTemporaryFile
from time import monotonic
from unittest.mock import patch

from django.core.cache import cache
from django.db import connection
from django.db.models import CharField, Func, Value
from django.db.models.query import QuerySet
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.rbac.models import Role
from apps.rbac.utils import assign_role
from apps.settlements.models import SellerLedgerEntry
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder


class StatementExportTests(TestCase):
    def setUp(self):
        cache.clear()
        builder = RefundEvidenceBuilder()
        self.seller = builder.seller()
        product = builder.product(self.seller, price=100)
        for day in range(1, 5):
            order, _items = builder.order([(product, 100)])
            builder.capture(order, paid_at=datetime(2026, 3, day, 10, tzinfo=UTC))
        self.assertEqual(SellerLedgerEntry.objects.filter(seller=self.seller).count(), 4)
        assign_role(self.seller, Role.objects.get(name="vendor"))
        self.api = APIClient()
        self.api.force_authenticate(self.seller)
        self.url = reverse("seller-financial-export")
        self.files = []

        def recorded(*args, **kwargs):
            self.files.append(SpooledTemporaryFile(*args, **kwargs))
            return self.files[-1]

        for module in ("apps.settlements.views", "apps.common.report_deadlines"):
            patcher = patch(f"{module}.SpooledTemporaryFile", recorded)
            patcher.start()
            self.addCleanup(patcher.stop)

    def state(self):
        """Backend, limits and open cursors of the connection."""
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_backend_pid(), current_setting('statement_timeout'), current_setting('lock_timeout'), (SELECT count(*) FROM pg_cursors)")
            return cursor.fetchone()

    def assert_refused(self, response, status, code, before):
        """No amount leaves the server, no file stays open and the same connection answers the next export."""
        self.assertEqual((response.status_code, response.data.get("code")), (status, code))
        self.assertFalse(response.streaming)
        self.assertNotIn("Content-Disposition", response)
        self.assertNotIn(b"100", response.content)
        self.assertTrue(self.files)
        self.assertTrue(all(file.closed for file in self.files))
        self.assertEqual(self.state(), before)
        response = self.api.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(b"".join(response.streaming_content).splitlines()), 5)
        # The test client closes the response after its last byte, as the server does.
        self.assertTrue(all(file.closed for file in self.files))
        self.assertEqual(self.state(), before)

    @override_settings(REPORT_EXPORT_MS=45000)
    def test_fetches_share_one_export_deadline(self):
        clock, limits, iterator, before = [0], [], QuerySet.iterator, self.state()

        def timed_rows(queryset, *, chunk_size):
            # One row per native FETCH, each of them 20 s after the one before.
            with closing(iterator(queryset, chunk_size=1)) as rows:
                for row in rows:
                    with connection.connection.cursor() as cursor:
                        cursor.execute("SELECT setting::integer FROM pg_settings WHERE name = 'statement_timeout'")
                        limits.append(cursor.fetchone()[0])
                    clock[0] += 20
                    yield row

        with (
            patch("apps.common.report_deadlines.monotonic", side_effect=lambda: clock[0]),
            patch.object(QuerySet, "iterator", timed_rows),
        ):
            response = self.api.get(self.url)
        self.assert_refused(response, 503, "report_timeout", before)
        self.assertEqual(limits, [45000, 25000, 5000])

    @override_settings(REPORT_EXPORT_MS=2500)
    def test_postgresql_cancels_the_fetch_that_exceeds_the_deadline(self):
        iterator, before = QuerySet.iterator, self.state()

        def slow_rows(queryset, *, chunk_size):
            # Without the sort PostgreSQL sleeps once for each fetched row, 4 s for all of them.
            nap = Func(Value(1.0), function="pg_sleep", output_field=CharField())
            return iterator(queryset.order_by().annotate(nap=nap), chunk_size=1)

        with patch.object(QuerySet, "iterator", slow_rows):
            started = monotonic()
            response = self.api.get(self.url)
            elapsed = monotonic() - started
        self.assert_refused(response, 503, "report_timeout", before)
        self.assertLess(elapsed, 4)

    def test_an_unsupported_row_withholds_the_rows_before_it(self):
        iterator, before = QuerySet.iterator, self.state()

        def second_row_fails(queryset, *, chunk_size):
            with closing(iterator(queryset, chunk_size=1)) as rows:
                for number, row in enumerate(rows):
                    yield (False, *row[1:]) if number == 1 else row

        with patch.object(QuerySet, "iterator", second_row_fails):
            response = self.api.get(self.url)
        self.assert_refused(response, 409, None, before)
