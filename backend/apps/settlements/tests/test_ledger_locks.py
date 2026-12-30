"""Payouts and refunds beside purchases, captures and account changes of the same sellers.

Real commits, bearer requests and PostgreSQL locks. A payout pauses inside its evidence check, which can take
seconds on a large ledger, and the tests look at what else can go on in the meantime.
"""
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as StillWaiting
from contextlib import contextmanager
from datetime import UTC, datetime
from decimal import Decimal
from functools import wraps
from itertools import count
from threading import Barrier, Event
from time import monotonic, sleep
from unittest import skipUnless
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.db import OperationalError, close_old_connections, connection, connections, transaction
from django.test import TransactionTestCase, override_settings
from django.test.utils import CaptureQueriesContext

from apps.accounts.models import User
from apps.accounts.offboarding import lock_seller
from apps.orders.models import CartItem, Order
from apps.orders.tests import test_bearer_checkout as checkout_locks
from apps.settlements import ownership, settlement_policy
from apps.settlements.models import (
    ConfirmedPayout,
    ConfirmedRefund,
    RefundAllocation,
    SellerLedgerEntry,
)
from apps.settlements.services import post_confirmed_payout, seller_balance
from apps.settlements.tests.refund_evidence_helpers import RefundEvidenceBuilder

SOLD = datetime(2026, 3, 1, 10, tzinfo=UTC)
CONFIRMED = datetime(2026, 3, 12, 10, tzinfo=UTC)


def in_thread(call):
    """Run in a session of its own and return the value or the kind of the refusal."""
    @wraps(call)
    def run(*args, **kwargs):
        close_old_connections()
        try:
            return call(*args, **kwargs)
        except ValidationError as exc:
            return exc.messages[0]
        except OperationalError as exc:
            return exc.__cause__.pgcode
        finally:
            connections.close_all()
    return run


class LedgerFixture:
    rounds = 5
    add = checkout_locks.BearerCheckoutLocks.add
    checkout = checkout_locks.BearerCheckoutLocks.checkout
    wait_for_blocked_request = checkout_locks.BearerCheckoutLocks.wait_for_blocked_request

    def setUp(self):
        checkout_locks.BearerCheckoutLocks.setUp(self)
        self.builder = RefundEvidenceBuilder()

    def delivered_sale(self, *stores, amount=100):
        """One captured and delivered order with a line of each store."""
        order, lines = self.builder.order([(self.stocks[store].product, amount) for store in stores])
        payment = self.builder.capture(order, paid_at=SOLD)
        Order.objects.filter(pk=order.pk).update(status="delivered", delivered_at=SOLD)
        return order, payment, lines

    @in_thread
    def payout(self, key, amount, store=0):
        return post_confirmed_payout(
            seller_id=self.users[store].pk, currency="IRR", amount=amount, external_reference=f"bank-{key}",
            idempotency_key=f"payout-{key}", confirmed_at=CONFIRMED,
        ).pk

    @in_thread
    def refund(self, sale, amounts, key):
        order, payment, lines = sale
        request = self.requests[key]
        return self.builder.refund(
            payment, request, [(line, amount, 0, 0) for line, amount in zip(lines, amounts, strict=True)], confirmed_at=CONFIRMED, key=key,
        ).pk

    def approve(self, sale, amounts, key):
        order, _payment, lines = sale
        self.requests = getattr(self, "requests", {})
        self.requests[key] = self.builder.approved_return(order, list(zip(lines, amounts, strict=True)))

    @contextmanager
    def payout_in_its_check(self, pool, *args):
        checking, finish = Event(), Event()
        real = ownership.checked_statement_entries

        def slow(*check):
            checking.set()
            finish.wait(20)
            return real(*check)

        with patch.object(ownership, "checked_statement_entries", slow), patch.object(settlement_policy, "checked_statement_entries", slow):
            future = pool.submit(self.payout, *args)
            try:
                self.assertTrue(checking.wait(10))
                yield future, finish
            finally:
                finish.set()

    def balance(self, store=0):
        return seller_balance(self.users[store].pk, "IRR")

    def reserved(self):
        for stock in self.stocks:
            stock.refresh_from_db()
        return [stock.reserved_quantity for stock in self.stocks]


@skipUnless(connection.vendor == "postgresql", "PostgreSQL row locks required")
@override_settings(SETTLEMENTS_LEDGER_ENABLED=True)
class PayoutLockTests(LedgerFixture, TransactionTestCase):
    def test_a_purchase_does_not_wait_for_the_evidence_check(self):
        self.delivered_sale(0)
        self.add(1, 0)
        with ThreadPoolExecutor(2) as pool, self.payout_in_its_check(pool, "a", 10) as (payout, finish):
            purchase = pool.submit(self.checkout, 1)
            try:
                first = purchase.result(timeout=4)
            except StillWaiting:
                first = "waited for the payout"
            finish.set()
            self.assertEqual(payout.result(timeout=10), ConfirmedPayout.objects.get().pk)
            self.assertEqual(purchase.result(timeout=10), 201)
        self.assertEqual(first, 201)
        self.assertEqual(self.reserved(), [1, 0])
        self.assertEqual(self.balance(), Decimal("80.00"))

    def test_two_payouts_cannot_spend_the_same_balance(self):
        self.delivered_sale(0)
        with ThreadPoolExecutor(2) as pool, self.payout_in_its_check(pool, "a", 90) as (first, finish):
            second = pool.submit(self.payout, "b", 90)
            self.wait_for_blocked_session()
            self.assertFalse(second.done())
            finish.set()
            self.assertEqual(first.result(timeout=10), ConfirmedPayout.objects.get().pk)
            self.assertIn("Payout exceeds", second.result(timeout=10))
        self.assertEqual(self.balance(), Decimal("0.00"))

    def test_one_confirmation_that_arrives_twice_is_posted_once(self):
        self.delivered_sale(0)
        with ThreadPoolExecutor(2) as pool, self.payout_in_its_check(pool, "a", 50) as (first, finish):
            second = pool.submit(self.payout, "a", 50)
            self.wait_for_blocked_session()
            finish.set()
            self.assertEqual({first.result(timeout=10), second.result(timeout=10)}, {ConfirmedPayout.objects.get().pk})
        self.assertEqual(self.balance(), Decimal("40.00"))

    def test_a_refund_waits_for_a_payout_of_one_of_its_sellers(self):
        self.delivered_sale(0)  # A line with an open return is never paid out.
        sale = self.delivered_sale(0, 1)
        self.approve(sale, (10, 10), "beside")
        with ThreadPoolExecutor(2) as pool, self.payout_in_its_check(pool, "a", 90) as (payout, finish):
            refund = pool.submit(self.refund, sale, (10, 10), "beside")
            self.wait_for_blocked_session()
            self.assertFalse(ConfirmedRefund.objects.exists())
            finish.set()
            payout.result(timeout=10)
            self.assertEqual(refund.result(timeout=10), ConfirmedRefund.objects.get().pk)
        self.assertEqual((self.balance(0), self.balance(1)), (Decimal("81.00"), Decimal("81.00")))

    def test_account_changes_still_wait_for_the_payout(self):
        self.delivered_sale(0)
        account = User.objects.all_with_deleted().filter(pk=self.users[0].pk)
        with ThreadPoolExecutor(2) as pool, self.payout_in_its_check(pool, "a", 10) as (payout, finish):
            # The lock of the final closing decision, which does not wait.
            with self.assertRaises(OperationalError) as refused, transaction.atomic():
                account.select_for_update(nowait=True).get()
            self.assertEqual(refused.exception.__cause__.pgcode, "55P03")

            @in_thread
            def suspend():
                with transaction.atomic():
                    seller = lock_seller(self.stores[0].pk)
                    seen = ConfirmedPayout.objects.count()
                    seller.status = "suspended"
                    seller.save(update_fields=["status"])
                    return seen

            suspension = pool.submit(suspend)
            self.wait_for_blocked_session()
            finish.set()
            payout.result(timeout=10)
            self.assertEqual(suspension.result(timeout=10), 1)

    def test_a_payout_waits_for_a_running_account_change(self):
        self.delivered_sale(0)
        with ThreadPoolExecutor(1) as pool:
            with transaction.atomic():
                lock_seller(self.stores[0].pk)
                payout = pool.submit(self.payout, "a", 10)
                self.wait_for_blocked_request()
                self.assertFalse(ConfirmedPayout.objects.exists())
            self.assertEqual(payout.result(timeout=10), ConfirmedPayout.objects.get().pk)

    def test_unknown_and_deleted_accounts_are_refused(self):
        self.delivered_sale(0)
        User.objects.filter(pk=self.users[0].pk).update(is_deleted=True)
        for seller_id in (self.users[0].pk, 0):
            with self.subTest(seller_id=seller_id), self.assertRaises(User.DoesNotExist):
                post_confirmed_payout(seller_id=seller_id, currency="IRR", amount=10, external_reference=f"bank-{seller_id}", idempotency_key=f"payout-{seller_id}", confirmed_at=CONFIRMED)
        self.assertFalse(ConfirmedPayout.objects.exists())

    def test_no_posting_writes_an_account_row(self):
        # Two shared holders that both want to write the row would end in a deadlock.
        self.delivered_sale(0)
        sale = self.delivered_sale(0, 1)
        self.approve(sale, (100, 100), "all")
        with CaptureQueriesContext(connection) as queries:
            self.assertTrue(ConfirmedPayout.objects.filter(pk=self.here(self.payout, "a", 10)).exists())
            self.assertTrue(ConfirmedRefund.objects.filter(pk=self.here(self.refund, sale, (100, 100), "all")).exists())
        writes = [q["sql"] for q in queries if q["sql"].startswith(("INSERT", "UPDATE", "DELETE"))]
        self.assertTrue(any('INTO "settlements_sellerledgerentry"' in sql for sql in writes))
        self.assertFalse([sql for sql in writes if '"accounts_' in sql.split("SET")[0].split("(")[0]])

    def here(self, call, *args):
        """The undecorated call in this session, so that its queries are captured."""
        return call.__func__.__wrapped__(self, *args)

    def wait_for_blocked_session(self):
        """Until any session of this database waits for another one."""
        with connection.cursor() as cursor:
            deadline = monotonic() + 6
            while monotonic() < deadline:
                cursor.execute("SELECT pg_stat_clear_snapshot()")
                cursor.execute("SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND cardinality(pg_blocking_pids(pid)) > 0)")
                if cursor.fetchone()[0]:
                    return
                sleep(0.02)
        self.fail("Nothing waited")


@override_settings(SETTLEMENTS_LEDGER_ENABLED=False)
class PayoutLockWithoutLedgerSwitchTests(PayoutLockTests):
    """The posting functions check the same evidence while the switch is off. Checkout then writes no allocation."""


@skipUnless(connection.vendor == "postgresql", "PostgreSQL row locks required")
@override_settings(SETTLEMENTS_LEDGER_ENABLED=True)
class RefundLockTests(LedgerFixture, TransactionTestCase):
    def test_a_refund_and_a_purchase_by_one_of_its_sellers_both_succeed(self):
        """The seller of shop 1 buys from shop 0 while a refund for both shops is posted."""
        sale = self.delivered_sale(0, 1)
        self.approve(sale, (100, 100), "race")
        self.add(1, 0)
        buyer_holds_account, refund_done = Event(), Event()

        def posting():
            try:
                self.assertTrue(buyer_holds_account.wait(10))
                return self.refund(sale, (100, 100), "race")
            finally:
                refund_done.set()

        def after_the_cart(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if 'FROM "orders_cart"' in sql and "FOR UPDATE" in sql and not buyer_holds_account.is_set():
                # The buyer holds the own account and next needs the one of shop 0. Give the refund time to take
                # shop 0 and to wait for the buyer, or to finish if nothing has to wait.
                buyer_holds_account.set()
                refund_done.wait(1.5)
            return result

        @in_thread
        def purchase():
            with connection.execute_wrapper(after_the_cart):
                return self.checkout(1)

        with ThreadPoolExecutor(2) as pool:
            refund, buying = pool.submit(posting), pool.submit(purchase)
            self.assertEqual((buying.result(timeout=20), refund.result(timeout=20)), (201, getattr(ConfirmedRefund.objects.first(), "pk", None)))
        self.assertEqual(ConfirmedRefund.objects.count(), 1)
        self.assertEqual(RefundAllocation.objects.count(), 2)
        self.assertEqual(SellerLedgerEntry.objects.filter(kind="refund").count(), 2)
        self.assertEqual((self.balance(0), self.balance(1)), (Decimal("0.00"), Decimal("0.00")))
        self.assertEqual(self.reserved(), [1, 0])
        self.assertFalse(CartItem.objects.exists())
        # The confirmation can be delivered again, and the buyer can order again.
        self.assertEqual(self.refund(sale, (100, 100), "race"), ConfirmedRefund.objects.get().pk)
        self.add(1, 0)
        self.assertEqual(self.checkout(1, key=1), 201)
        self.assertEqual(SellerLedgerEntry.objects.filter(kind="refund").count(), 2)
        self.assertEqual(self.reserved(), [2, 0])

    def test_a_refund_that_fails_halfway_leaves_nothing_behind(self):
        order, payment, _lines = sale = self.delivered_sale(0, 1)
        self.approve(sale, (100, 100), "again")
        self.add(1, 0)
        create, entries = SellerLedgerEntry.objects.create, count()

        def second_entry_fails(**values):
            if next(entries):
                raise RuntimeError("synthetic failure")
            return create(**values)

        with ThreadPoolExecutor(1) as pool:
            with patch.object(SellerLedgerEntry.objects, "create", second_entry_fails), self.assertRaisesMessage(RuntimeError, "synthetic failure"):
                pool.submit(self.refund, sale, (100, 100), "again").result(timeout=10)
            self.assertFalse(ConfirmedRefund.objects.exists() or RefundAllocation.objects.exists())
            self.assertFalse(SellerLedgerEntry.objects.filter(kind="refund").exists())
            payment.refresh_from_db()
            order.refresh_from_db()
            self.assertEqual((payment.status, order.status), ("success", "delivered"))
            self.assertEqual((self.balance(0), self.balance(1)), (Decimal("90.00"), Decimal("90.00")))
            with connection.cursor() as cursor:
                cursor.execute("SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND database = (SELECT oid FROM pg_database WHERE datname = current_database())")
                self.assertEqual(cursor.fetchone()[0], 0)
            # Nothing holds back the next purchase or the repeated confirmation.
            self.assertEqual(pool.submit(self.checkout, 1).result(timeout=10), 201)
            self.assertEqual(pool.submit(self.refund, sale, (100, 100), "again").result(timeout=10), ConfirmedRefund.objects.get().pk)
        self.assertEqual(SellerLedgerEntry.objects.filter(kind="refund").count(), 2)
        self.assertEqual((self.balance(0), self.balance(1)), (Decimal("0.00"), Decimal("0.00")))
        self.assertEqual(self.reserved(), [1, 0])

    def test_refunds_with_the_same_sellers_in_another_order_do_not_deadlock(self):
        sales = [self.delivered_sale(0, 1), self.delivered_sale(1, 0)]
        for number, sale in enumerate(sales):
            self.approve(sale, (100, 100), f"cross-{number}")
        start = Barrier(2)

        def posting(number):
            start.wait(10)
            return self.refund(sales[number], (100, 100), f"cross-{number}")

        with ThreadPoolExecutor(2) as pool:
            posted = [future.result(timeout=20) for future in [pool.submit(posting, number) for number in range(2)]]
        self.assertEqual(sorted(posted, key=str), sorted(ConfirmedRefund.objects.values_list("pk", flat=True), key=str))
        self.assertEqual(SellerLedgerEntry.objects.filter(kind="refund").count(), 4)
        self.assertEqual((self.balance(0), self.balance(1)), (Decimal("0.00"), Decimal("0.00")))


@override_settings(SETTLEMENTS_LEDGER_ENABLED=False)
class RefundLockWithoutLedgerSwitchTests(RefundLockTests):
    pass
