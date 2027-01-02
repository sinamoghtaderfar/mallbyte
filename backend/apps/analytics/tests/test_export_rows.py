"""PERF-12: an export holds one row at a time, reads one snapshot, and never passes off a part as the file."""
import csv
import gc
import io
import json
import os
import weakref
from contextlib import contextmanager, nullcontext
from datetime import UTC, datetime
from tempfile import SpooledTemporaryFile, TemporaryDirectory
from unittest.mock import patch

from django.core.signals import request_finished
from django.db import OperationalError, close_old_connections, connection, transaction
from django.db.models.signals import post_init
from django.test import TransactionTestCase, override_settings
from django.urls import reverse
from openpyxl import Workbook, load_workbook
from openpyxl.cell.cell import Cell
from rest_framework.test import APIRequestFactory, APITestCase, force_authenticate

from apps.accounts.models import User
from apps.analytics.models import AnalyticsGeneratedReport
from apps.analytics.services import build_csv_export_data
from apps.analytics.tasks import generate_analytics_report
from apps.analytics.views import AnalyticsExportView
from apps.common.exports import safe_spreadsheet_value
from apps.inventory.models import Stock, Warehouse
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.products.models import Category, Product
from apps.products.querysets import catalog_queryset
from apps.products.views import ProductExportView
from apps.returns.models import ReturnRequest
from apps.reviews.models import ProductReview
from apps.support.models import SupportTicket

ROWS = 12
CITY = '=1+1, "شهر"\nBerlin'


@contextmanager
def alive(model):
    """Count the instances of a model that exist at the same time."""
    seen = {"now": 0, "most": 0}

    def gone():
        seen["now"] -= 1

    def made(instance, **kwargs):
        seen["now"] += 1
        seen["most"] = max(seen["most"], seen["now"])
        weakref.finalize(instance, gone)

    post_init.connect(made, sender=model, weak=False)
    try:
        yield seen
    finally:
        post_init.disconnect(made, sender=model)


def open_cursors():
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM pg_cursors WHERE name LIKE '\\_django%%'")
        return cursor.fetchone()[0]


def fail_on_cell(value):
    if value == "Product 5":
        raise ValueError("Synthetic worksheet write failure")
    return safe_spreadsheet_value(value)


def breaking_rows(statement):
    """One good row, then a statement that fails or takes too long."""
    yield ["complete"]
    with connection.cursor() as cursor:
        cursor.execute(statement)
    yield ["unreachable"]


class ExportRowsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user(email="export-admin@example.test", is_superuser=True)
        buyer = User.objects.create_user(email="export-buyer@example.test")
        seller = User.objects.create_user(email="export-seller@example.test", is_seller=True)
        category = Category.objects.create(name="Export", slug="export")
        numbers = range(ROWS)
        cls.orders = Order.objects.bulk_create([Order(user=buyer, order_number=f"EXP-{n:02}", subtotal=100, total_amount=100, city=CITY) for n in numbers])
        Payment.objects.bulk_create([Payment(order=order, user=buyer, payment_number=f"PAY-{order.order_number}", status="success", amount=100) for order in cls.orders])
        products = Product.objects.bulk_create([
            Product(seller=seller, category=category, name=f"Product {n}", slug=f"export-{n}", sku=f"EXPORT-{n}", price=100, status="approved") for n in numbers
        ])
        warehouses = [Warehouse.objects.create(name=name, code=name) for name in ("EX1", "EX2")]
        Stock.objects.bulk_create([Stock(product=product, warehouse=warehouse, quantity=5, reserved_quantity=1) for product in products for warehouse in warehouses])
        SupportTicket.objects.bulk_create([SupportTicket(customer=buyer, ticket_number=f"TIC-{n}", subject="Question", order=cls.orders[n]) for n in numbers])
        ReturnRequest.objects.bulk_create([ReturnRequest(customer=buyer, order=order, request_number=f"RMA-{order.order_number}") for order in cls.orders])
        ProductReview.objects.bulk_create([ProductReview(customer=buyer, product=product, rating=5, title="Good", comment="Good") for product in products])

    def setUp(self):
        self.client.force_authenticate(self.admin)

    def export(self, report="orders"):
        return self.client.get(reverse("analytics-export"), {"report": report, "period": "all"})

    def rows(self, body):
        return list(csv.reader(io.StringIO(body.decode())))

    def test_no_platform_export_collects_its_rows(self):
        # The payments export waits for PERF-03, which rewrites its query.
        for report, model in {"sales": Payment, "orders": Order, "products": Product, "support": SupportTicket, "returns": ReturnRequest, "reviews": ProductReview}.items():
            with self.subTest(report=report), alive(model) as seen:
                response = self.export(report)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(self.rows(b"".join(response))), ROWS + 1)
                self.assertLessEqual(seen["most"], 2)

    def test_the_catalog_export_does_not_collect_its_rows(self):
        # Savepoint, report slot, previous limits, all rows, release, request log.
        with alive(Product) as seen, self.assertNumQueries(6):
            response = self.client.get(reverse("product-export"))
            rows = self.rows(b"".join(response))
        self.assertLessEqual(seen["most"], 2)
        self.assertEqual(rows[0], ["ID", "Name", "Price", "Stock", "Status", "Category", "Brand", "Created At"])
        self.assertEqual([row[1] for row in rows[1:]], [f"Product {n}" for n in reversed(range(ROWS))])
        self.assertEqual({tuple(row[2:7]) for row in rows[1:]}, {("100", "10", "approved", "Export", "'-")})

    def test_the_excel_export_collects_neither_rows_nor_cells(self):
        cells, save = [], Workbook.save

        def count_cells(workbook, target):
            cells.append(sum(isinstance(item, Cell) for item in gc.get_objects()))
            return save(workbook, target)

        with alive(Product) as seen, patch.object(Workbook, "save", count_cells):
            response = self.client.get(reverse("product-export"), {"export_format": "excel"})
        self.assertLessEqual(seen["most"], 2)
        self.assertLess(cells[0], ROWS)
        rows = list(load_workbook(io.BytesIO(response.content)).active.values)
        self.assertEqual(rows[0], ("ID", "Name", "Price", "Stock", "Status", "Category", "Brand", "Created At"))
        self.assertEqual([row[1] for row in rows[1:]], [f"Product {n}" for n in reversed(range(ROWS))])
        self.assertEqual({row[2:7] for row in rows[1:]}, {(100, 10, "approved", "Export", "'-")})

    @override_settings(REPORT_EXPORT_MS=45000)
    def test_excel_deadline_stops_the_cursor_before_compressing_the_workbook(self):
        clock, limits = [0.0], []

        def products():
            rows = catalog_queryset(Product.objects.all()).prefetch_related(None)
            for product in rows.iterator(chunk_size=1):
                # Native server-side fetches bypass the Django execution wrapper.
                with connection.connection.cursor() as cursor:
                    cursor.execute("SELECT setting::integer FROM pg_settings WHERE name = 'statement_timeout'")
                    limits.append(cursor.fetchone()[0])
                clock[0] += 14
                yield product

        with (
            TemporaryDirectory() as folder,
            patch("tempfile.tempdir", folder),
            patch("apps.common.report_deadlines.monotonic", side_effect=lambda: clock[0]),
            patch("apps.products.views.catalog_queryset") as catalog,
            patch.object(Workbook, "save") as save,
        ):
            catalog.return_value.prefetch_related.return_value.iterator.return_value = products()
            response = self.client.get(reverse("product-export"), {"export_format": "excel"})
            self.assertEqual((response.status_code, response.data["code"]), (503, "report_timeout"))
            self.assertEqual(limits, [45000, 31000, 17000, 3000])
            save.assert_not_called()
            self.assertEqual(os.listdir(folder), [])
            self.assertEqual(open_cursors(), 0)

    def test_xml_controls_are_removed_before_formula_detection(self):
        source = "\x0b=Größe\tEnglish\nTürkçe فارسی\r\x01\x1f\ufffe\uffff"
        product = Product.objects.filter(slug="export-5")
        product.update(name=source)
        response = self.client.get(reverse("product-export"), {"export_format": "excel"})
        self.assertEqual(response.status_code, 200)
        rows = list(load_workbook(io.BytesIO(response.content)).active.values)
        self.assertEqual(len(rows), ROWS + 1)
        expected = "'=Größe\tEnglish\nTürkçe فارسی\r"
        self.assertEqual(safe_spreadsheet_value(source), expected)
        # XML parsers can normalize CR to LF.
        self.assertIn(expected.replace("\r", "\n"), [str(row[1]).replace("\r", "\n") for row in rows])
        self.assertEqual(product.get().name, source)

    @patch("apps.products.views.safe_spreadsheet_value", new=fail_on_cell)
    def test_an_excel_export_that_fails_closes_its_query(self):
        self.client.raise_request_exception = False
        response = self.client.get(reverse("product-export"), {"export_format": "excel"})
        self.assertEqual(response.status_code, 500)
        # The error holds the variables of the view. When they go, nothing may reach the database any more:
        # closing the query only now would break the transaction that is open at that moment.
        self.client.exc_info = response = None
        gc.collect()
        self.assertEqual(open_cursors(), 0)

    @patch("apps.products.views.safe_spreadsheet_value", new=fail_on_cell)
    def test_an_excel_export_that_fails_leaves_no_file(self):
        self.client.raise_request_exception = False
        with TemporaryDirectory() as folder, patch("tempfile.tempdir", folder):
            response = self.client.get(reverse("product-export"), {"export_format": "excel"})
            self.assertEqual((response.status_code, os.listdir(folder)), (500, []))

    def test_a_scheduled_report_does_not_collect_its_rows(self):
        report = AnalyticsGeneratedReport.objects.create(report_type="orders", period="all")
        with alive(Order) as seen:
            generate_analytics_report(str(report.pk))
        report.refresh_from_db()
        self.assertEqual((report.status, report.rows_count), ("success", ROWS))
        self.assertLessEqual(seen["most"], 2)
        with report.file.open("rb") as stored:
            self.assertEqual(stored.read(), b"".join(self.export()))

    def test_bytes_and_length_of_a_file(self):
        order = self.orders[0]
        Order.objects.filter(pk=order.pk).update(created_at=datetime(2020, 5, 5, 12, 30, tzinfo=UTC))
        response = self.client.get(reverse("analytics-export"), {"report": "orders", "start_date": "2020-05-05", "end_date": "2020-05-05"})
        body = b"".join(response)
        self.assertEqual(body.decode(), (
            "order_number,customer_id,customer_email,status,payment_status,subtotal,discount_amount,shipping_cost,tax_amount,total_amount,city,paid_at,cancelled_at,delivered_at,created_at\r\n"
            f'EXP-00,{order.user_id},export-buyer@example.test,pending_payment,unpaid,100.00,0.00,0.00,0.00,100.00,"\'=1+1, ""شهر""\nBerlin",,,,2020-05-05T12:30:00+00:00\r\n'
        ))
        # A download that breaks off is shorter than announced.
        self.assertEqual(int(response["Content-Length"]), len(body))

    def test_an_error_between_two_rows_is_an_error_and_not_a_file(self):
        self.client.raise_request_exception = False
        payload = {"filename": "export.csv", "headers": ["title"], "rows": breaking_rows("SELECT 1 / 0")}
        with patch("apps.analytics.views.build_csv_export_data", return_value=payload):
            response = self.export()
        self.assertEqual(response.status_code, 500)
        self.assertNotIn(b"complete", b"".join(response))
        self.assertEqual(open_cursors(), 0)

    @override_settings(REPORT_EXPORT_MS=150)
    def test_a_deadline_between_two_rows_is_an_error_and_not_a_file(self):
        payload = {"filename": "export.csv", "headers": ["title"], "rows": breaking_rows("SELECT pg_sleep(0.6)")}
        with patch("apps.analytics.views.build_csv_export_data", return_value=payload):
            response = self.export()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(json.loads(b"".join(response))["code"], "report_timeout")

    @override_settings(REPORT_EXPORT_MS=1, REPORT_READ_MS=1, REPORT_LOCK_MS=1)
    def test_the_catalog_export_has_the_deadline_of_a_report(self):
        response = self.client.get(reverse("product-export"))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(json.loads(b"".join(response))["code"], "report_timeout")

    def test_an_abandoned_download_leaves_no_file_and_no_cursor(self):
        # The end of a request would close the connection of this test.
        request_finished.disconnect(close_old_connections)
        self.addCleanup(request_finished.connect, close_old_connections)
        for view in (AnalyticsExportView, ProductExportView):
            staged = []

            def stage(*args, files=staged, **kwargs):
                files.append(SpooledTemporaryFile(*args, **kwargs))
                return files[-1]

            request = APIRequestFactory().get("/", {"report": "orders", "period": "all"})
            force_authenticate(request, self.admin)
            with self.subTest(view=view.__name__), patch("apps.common.report_deadlines.SpooledTemporaryFile", side_effect=stage):
                response = view.as_view()(request)
                self.assertEqual(open_cursors(), 0)
                self.assertEqual([file.closed for file in staged], [False])
                next(iter(response))
                response.close()
                self.assertEqual([file.closed for file in staged], [True])

    def test_a_scheduled_report_that_breaks_off_stores_nothing(self):
        report = AnalyticsGeneratedReport.objects.create(report_type="orders", period="all")

        def rows():
            yield ["complete"]
            raise OperationalError("connection lost")

        payload = {"filename": "export.csv", "headers": ["title"], "rows": rows()}
        storage = type(AnalyticsGeneratedReport._meta.get_field("file").storage)
        with patch("apps.analytics.tasks.build_csv_export_data", return_value=payload), patch.object(storage, "save") as save:
            with patch.object(generate_analytics_report, "retry", side_effect=OSError("retry requested")) as retry, self.assertRaises(OSError):
                generate_analytics_report(str(report.pk))
        retry.assert_called_once()
        save.assert_not_called()
        report.refresh_from_db()
        self.assertEqual((report.status, bool(report.file), report.rows_count), ("failed", False, 0))


class ExportSnapshotTests(TransactionTestCase):
    def test_changes_of_others_while_a_file_is_written_are_not_in_it(self):
        buyer = User.objects.create_user(email="snapshot@example.test")
        for mode, scope in {"web request": transaction.atomic, "worker": nullcontext}.items():
            Order.objects.all().delete()
            Order.objects.bulk_create([Order(user=buyer, order_number=f"SNAP-{n}", subtotal=1, total_amount=1, city="before") for n in range(3)])
            with self.subTest(mode=mode), scope(), patch("apps.analytics.services.exports.ROWS_PER_FETCH", 1):
                rows = iter(build_csv_export_data(report="orders", period="all")["rows"])
                cities = [next(rows)[10]]
                other = connection.copy()
                try:
                    with other.cursor() as cursor:
                        cursor.execute("UPDATE orders_order SET city = 'after'")
                finally:
                    other.close()
                cities += [row[10] for row in rows]
                self.assertEqual(cities, ["before"] * 3)
            self.assertEqual(open_cursors(), 0)
