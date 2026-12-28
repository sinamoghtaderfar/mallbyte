"""Build and verify the synthetic benchmark datasets. Runs in the tools container.

    dataset.py augment                    complete the seeded base (translations, carts, ...)
    dataset.py scale --factor N           add N - 1 consistent copies of the base
    dataset.py request-logs --rows N      add request log history for the last 30 days
    dataset.py identities                 create the benchmark accounts and mint their tokens
    dataset.py verify                     row counts, distributions and consistency checks

The base comes from the repository's own ``seed_marketplace_demo`` command. Every added
row is derived from a base row with fixed offsets and md5 of its key, so the same base and
factor always give the same rows. All names, addresses and references are synthetic.

Copies widen the marketplace: new sellers, customers, products and orders. Two accounts are
shared by every copy, so they grow in depth instead: the first seller (one tenth of the
catalog and of all orders) and one ordinary customer (five orders per copy).
"""

import argparse
import json
import os
import sys
import time

import django

django.setup()

from django.apps import apps  # noqa: E402
from django.conf import settings  # noqa: E402
from django.db import connection, models, transaction  # noqa: E402
from django.db.models import Count  # noqa: E402
from django.utils import timezone  # noqa: E402

OFFSET = 10_000_000  # Added to every bigint key of copy k, times k.
SHIFT = "interval '7 minutes'"  # Copy k is this much earlier, times k: no future timestamps.

COPIED = [apps.get_model(label) for label in """
    accounts.User rbac.UserRole accounts.Seller products.Brand products.Product products.ProductImage
    products.ProductTranslation inventory.Stock inventory.StockMovement orders.Order orders.OrderItem
    orders.OrderStatusHistory orders.SellerOrderFulfillment orders.SellerOrderFulfillmentHistory orders.Cart
    orders.CartItem discounts.DiscountUsage payments.Payment payments.PaymentEvent shipping.Shipment
    shipping.ShipmentEvent returns.ReturnRequest returns.ReturnItem returns.ReturnStatusHistory
    settlements.ItemAllocation settlements.ConfirmedRefund settlements.RefundAllocation
    settlements.SellerLedgerEntry settlements.ConfirmedPayout reviews.ProductReview support.SupportTicket
    support.TicketMessage notifications.Notification""".split()]

quote = connection.ops.quote_name


def table(label):
    return quote(apps.get_model(label)._meta.db_table)


def guard():
    """Refuse anything that is not one of this stack's own databases."""
    name = settings.DATABASES["default"]["NAME"]
    if not name.startswith("bench_") or settings.DATABASES["default"]["USER"] != "bench":
        sys.exit("dataset.py runs only on the bench_* databases of the benchmark stack.")
    return name


def run(cursor, sql, params=None):
    cursor.execute(sql, params)
    return cursor.rowcount


# --- base completion -------------------------------------------------------------------

def augment():
    """Records the demo seeder does not create, in proportions a storefront would show."""
    done = {}
    with transaction.atomic(), connection.cursor() as c:
        if run(c, f"SELECT 1 FROM {table('orders.Cart')} LIMIT 1"):
            sys.exit("The base is already complete.")
        # Three in ten products and every category have a published Persian translation.
        done["product_translations"] = run(c, f"""
            INSERT INTO {table('products.ProductTranslation')}
              (language, status, published_at, created_at, updated_at, product_id, name, short_description, description, meta_title, meta_description)
            SELECT 'fa', 'published', created_at, created_at, created_at, id,
                   'چاپ هنری شماره ' || id, 'چاپ آرشیوی روی کاغذ مات', 'چاپ هنری مستقل روی کاغذ مات، شماره ' || id || '. ارسال در بسته‌بندی محکم.', '', ''
            FROM {table('products.Product')} WHERE id % 10 < 3""")
        done["category_translations"] = run(c, f"""
            INSERT INTO {table('products.CategoryTranslation')} (language, status, published_at, created_at, updated_at, category_id, name, description)
            SELECT 'fa', 'published', created_at, created_at, created_at, id, 'دسته ' || id, '' FROM {table('products.Category')}""")
        # One in twelve captured orders had an earlier declined attempt.
        done["declined_attempts"] = run(c, f"""
            INSERT INTO {table('payments.Payment')}
              (payment_number, order_id, user_id, provider, status, amount, currency, gateway_reference, gateway_response, failure_reason, failed_at, created_at, updated_at)
            SELECT payment_number || '-A', order_id, user_id, provider, 'failed', amount, currency, '', '{{}}', 'Simulated declined payment',
                   created_at + interval '1 minute', created_at - interval '1 minute', created_at + interval '1 minute'
            FROM {table('payments.Payment')} WHERE status = 'success' AND id % 12 = 0""")
        done["payment_events"] = run(c, f"""
            INSERT INTO {table('payments.PaymentEvent')} (payment_id, event_type, old_status, new_status, message, data, created_at)
            SELECT p.id, e.kind, e.old, CASE WHEN e.old = '' THEN 'pending' ELSE p.status END, '', '{{}}', COALESCE(p.paid_at, p.failed_at, p.created_at)
            FROM {table('payments.Payment')} p CROSS JOIN (VALUES ('payment_created', ''), ('payment_result', 'pending')) e(kind, old)""")
        done["notifications"] = run(c, f"""
            INSERT INTO {table('notifications.Notification')}
              (user_id, title, message, notification_type, channel, priority, is_read, read_at, related_object_type, related_object_id,
               action_url, metadata, template_key, template_context, language, created_at, updated_at)
            SELECT o.user_id, 'Order update', 'Order ' || o.order_number || ' is now ' || h.new_status || '.', 'order', 'in_app', 'normal',
                   h.id % 4 <> 0, CASE WHEN h.id % 4 <> 0 THEN h.created_at + interval '1 hour' END, 'order', o.id::text,
                   '/account/orders/' || o.id, '{{}}', '', '{{}}', 'en', h.created_at, h.created_at
            FROM {table('orders.OrderStatusHistory')} h JOIN {table('orders.Order')} o ON o.id = h.order_id
            WHERE h.new_status IN ('paid', 'shipped', 'delivered', 'cancelled')""")
        # Three in ten customers have a cart with one to four lines.
        done["carts"] = run(c, f"""
            INSERT INTO {table('orders.Cart')} (user_id, created_at, updated_at)
            SELECT DISTINCT user_id, now(), now() FROM {table('orders.Order')} WHERE user_id % 10 < 3""")
        done["cart_items"] = run(c, f"""
            INSERT INTO {table('orders.CartItem')} (cart_id, product_id, quantity, unit_price, created_at, updated_at)
            SELECT cart.id, p.id, 1, p.price, now(), now()
            FROM (SELECT id, row_number() OVER (ORDER BY id) AS n FROM {table('orders.Cart')}) cart
            CROSS JOIN LATERAL generate_series(0, cart.n % 4) line
            JOIN (SELECT id, price, row_number() OVER (ORDER BY id) AS n, count(*) OVER () AS total FROM {table('products.Product')}) p
              ON p.n = (cart.n * 37 + line * 101) % p.total + 1""")
        done["ticket_replies"] = run(c, f"""
            INSERT INTO {table('support.TicketMessage')} (ticket_id, sender_id, message, is_internal_note, created_at, updated_at)
            SELECT t.id, t.customer_id, 'Follow-up ' || n, false, t.created_at + n * interval '20 minutes', t.created_at + n * interval '20 minutes'
            FROM {table('support.SupportTicket')} t CROSS JOIN LATERAL generate_series(1, t.id % 4) n""")
    return done


# --- scaling ---------------------------------------------------------------------------

def shared_accounts():
    """(seller user, that seller's brand, customer) that every copy reuses."""
    seller = apps.get_model("accounts.Seller").objects.order_by("pk").values_list("user_id", flat=True)[0]
    brand = apps.get_model("products.Product").objects.filter(seller_id=seller).order_by("pk").values_list("brand_id", flat=True)[0]
    customers = apps.get_model("orders.Order").objects.values("user_id").annotate(n=Count("pk")).filter(n=5).order_by("user_id")
    return seller, brand, customers[0]["user_id"]


TEXT_KEYS = {
    ("accounts.User", "email"): "replace(t.email, '@', '.c' || k || '@')",
    ("accounts.Seller", "store_name"): "t.store_name || ' ' || k",
    ("accounts.Seller", "store_slug"): "t.store_slug || '-' || k",
    ("accounts.Seller", "business_email"): "replace(t.business_email, '@', '.c' || k || '@')",
    ("products.Brand", "name"): "t.name || ' ' || k",
    ("products.Brand", "slug"): "t.slug || '-' || k",
    # A distinct token per product keeps narrow searches narrow at every size.
    ("products.Product", "name"): "left(t.name, 240) || ' ' || substr(md5(t.id || ':' || k), 1, 8)",
    ("products.Product", "slug"): "left(t.slug, 45) || '-' || k",
    ("products.Product", "sku"): "t.sku || '-' || k",
    ("orders.OrderItem", "product_name"): "left(t.product_name, 240) || ' ' || substr(md5(t.product_id || ':' || k), 1, 8)",
    ("orders.OrderItem", "product_sku"): "t.product_sku || '-' || k",
    ("orders.Order", "order_number"): "t.order_number || '-' || k",
    ("payments.Payment", "payment_number"): "t.payment_number || '-' || k",
    ("payments.Payment", "gateway_reference"): "CASE WHEN t.gateway_reference = '' THEN '' ELSE t.gateway_reference || '-' || k END",
    ("shipping.Shipment", "shipment_number"): "t.shipment_number || '-' || k",
    ("shipping.Shipment", "tracking_number"): "t.tracking_number || '-' || k",
    ("returns.ReturnRequest", "request_number"): "t.request_number || '-' || k",
    ("settlements.ConfirmedRefund", "gateway_reference"): "t.gateway_reference || '-' || k",
    ("settlements.ConfirmedRefund", "idempotency_key"): "t.idempotency_key || '-' || k",
    ("settlements.ConfirmedPayout", "external_reference"): "t.external_reference || '-' || k",
    ("settlements.ConfirmedPayout", "idempotency_key"): "t.idempotency_key || '-' || k",
    ("support.SupportTicket", "ticket_number"): "t.ticket_number || '-' || k",
    ("inventory.StockMovement", "reference_id"):
        "CASE WHEN t.reference_id LIKE 'payment:%%' THEN 'payment:' || (split_part(t.reference_id, ':', 2)::bigint + k * {offset}) ELSE t.reference_id END",
    ("notifications.Notification", "related_object_id"): "(t.related_object_id::bigint + k * {offset})::text",
}


def source_key(payment_offset):
    """The ledger's natural key embeds other keys: capture:<payment>:<allocation>, refund:<refund>:<allocation>, payout:<payout>."""
    parts = "split_part(t.source_key, ':', {n})::bigint + k * {offset}"
    first, second = parts.format(n=2, offset=payment_offset), parts.format(n=3, offset=payment_offset)
    return f"""CASE t.kind WHEN 'payout' THEN 'payout:' || ({first})
               ELSE split_part(t.source_key, ':', 1) || ':' || ({first}) || ':' || ({second}) END"""


def scale(factor):
    User = apps.get_model("accounts.User")
    seller, brand, customer = shared_accounts()
    shared = {User: (seller, customer), apps.get_model("products.Brand"): (brand,)}
    label = lambda model: model._meta.label  # noqa: E731

    def moved(column, model):
        """The key a copied reference points to."""
        keep = shared.get(model, ())
        value = f"t.{quote(column)} + k * {OFFSET}"
        return f"CASE WHEN t.{quote(column)} IN ({', '.join(map(str, keep))}) THEN t.{quote(column)} ELSE {value} END" if keep else value

    def expression(model, field):
        key = (label(model), field.name)
        if field.primary_key:
            return f"t.{quote(field.column)} + k * {OFFSET}"
        if key == ("settlements.SellerLedgerEntry", "source_key"):
            return source_key(OFFSET)
        if key in TEXT_KEYS:
            return TEXT_KEYS[key].format(offset=OFFSET)
        if field.is_relation and field.related_model in COPIED:
            return moved(field.column, field.related_model)
        if isinstance(field, models.DateTimeField):
            return f"t.{quote(field.column)} - k * {SHIFT}"
        return f"t.{quote(field.column)}"

    # Rows that belong to a shared account and may exist only once.
    owners = f"({seller}, {customer})"
    carts = f"(SELECT id FROM {table('orders.Cart')} WHERE user_id IN {owners})"
    once = {
        "accounts.User": f"t.id NOT IN {owners}", "rbac.UserRole": f"t.user_id NOT IN {owners}",
        "accounts.Seller": f"t.user_id NOT IN {owners}", "products.Brand": f"t.id <> {brand}",
        "orders.Cart": f"t.user_id NOT IN {owners}", "orders.CartItem": f"t.cart_id NOT IN {carts}",
    }
    timings = {}
    with connection.cursor() as c:
        run(c, "SET synchronous_commit = off")
        run(c, "SET maintenance_work_mem = '256MB'")
        if run(c, f"SELECT 1 FROM {table('orders.Order')} WHERE id > %s LIMIT 1", [OFFSET]):
            sys.exit("This database is already scaled.")
    with transaction.atomic(), connection.cursor() as c:
        for model in COPIED:
            started = time.monotonic()
            fields = [f for f in model._meta.local_concrete_fields if not getattr(f, "generated", False)]
            columns = ", ".join(quote(f.column) for f in fields)
            values = ", ".join(expression(model, f) for f in fields)
            where = f"WHERE {once[label(model)]}" if label(model) in once else ""
            rows = run(c, f"INSERT INTO {quote(model._meta.db_table)} ({columns}) SELECT {values} "
                          f"FROM {quote(model._meta.db_table)} t CROSS JOIN generate_series(1, {int(factor) - 1}) k {where}")
            timings[label(model)] = {"rows": rows, "seconds": round(time.monotonic() - started, 1)}
        # Counters that summarise the shared accounts and the shared discounts.
        run(c, f"UPDATE {table('accounts.Seller')} SET total_orders = total_orders * %s, total_sales = total_sales * %s, balance = balance * %s WHERE user_id = %s",
            [factor, factor, factor, seller])
        run(c, f"UPDATE {table('discounts.Discount')} d SET used_count = u.n FROM (SELECT discount_id, count(*) n FROM {table('discounts.DiscountUsage')} GROUP BY 1) u WHERE u.discount_id = d.id")
        run(c, "SET CONSTRAINTS ALL IMMEDIATE")
        for model in COPIED:
            run(c, f"SELECT setval(pg_get_serial_sequence('{model._meta.db_table}', 'id'), (SELECT max(id) FROM {quote(model._meta.db_table)}))")
    with connection.cursor() as c:
        run(c, "VACUUM (ANALYZE)")
    return {"factor": factor, "tables": timings}


def request_logs(rows):
    """Thirty days of request history with fixed pseudo-random paths, status codes and durations."""
    def unit(salt):  # uniform [0, 1) from md5, so repeated builds match
        return f"(('x' || substr(md5('{salt}' || i), 1, 8))::bit(32)::bigint / 4294967296.0)"

    paths = ["/api/products/products/"] * 30 + ["/api/products/products/%s/"] * 25 + ["/api/products/categories/"] * 12 \
        + ["/api/auth/token/refresh/"] * 8 + ["/api/orders/cart/"] * 8 + ["/api/orders/orders/"] * 6 + ["/api/notifications/"] * 5 \
        + ["/api/orders/orders/seller/"] * 3 + ["/api/auth/profile/"] * 2 + ["/api/analytics/dashboard/"]
    with transaction.atomic(), connection.cursor() as c:
        run(c, f"SELECT array_agg(id ORDER BY id) FROM (SELECT id FROM {table('accounts.User')} ORDER BY id LIMIT 5000) u")
        users = c.fetchone()[0]
        added = run(c, f"""
            INSERT INTO {table('observability.RequestLog')}
              (id, user_id, request_id, method, path, query_string, status_code, duration_ms, ip_address, user_agent, response_size_bytes, metadata, created_at)
            SELECT md5('request-log' || i)::uuid,
                   CASE WHEN {unit('a')} < 0.4 THEN (%s::bigint[])[1 + floor({unit('u')} * %s)::int] END,
                   md5('request' || i), 'GET',
                   replace((%s::text[])[1 + floor({unit('p')} * %s)::int], '%%s', (1 + floor({unit('d')} * 500))::text), '',
                   CASE WHEN {unit('s')} < 0.003 THEN 500 WHEN {unit('s')} < 0.02 THEN 404 WHEN {unit('s')} < 0.03 THEN 401 ELSE 200 END,
                   (12 - 45 * ln(1 - {unit('t')} * 0.9999))::int, ('10.0.' || i %% 250 || '.' || i %% 200)::inet, 'benchmark-history', 4000,
                   '{{}}', now() - {unit('c')} * interval '30 days'
            FROM generate_series(1, %s) i""", [users, len(users), paths, len(paths), rows])
    with connection.cursor() as c:
        run(c, f"VACUUM (ANALYZE) {table('observability.RequestLog')}")
    return {"rows": added}


# --- identities ------------------------------------------------------------------------

def identities(customers=200, sellers=20):
    """Synthetic accounts and their access tokens. The file stays in the ignored state directory."""
    from apps.accounts.auth_tokens import issue_user_tokens
    from apps.accounts.mfa import encrypt_secret, issue_privileged_tokens, new_secret
    from apps.accounts.mfa_models import AdminMFADevice
    from apps.accounts.models import Seller, User
    from apps.rbac.models import Role, UserRole

    def privileged(email, *, superuser, role=None):
        user = User.objects.filter(email=email).first()
        if user is None:
            user = User.objects.create_user(email=email, password=None, full_name="Benchmark operator", email_verified=True)
            if superuser:
                User.objects.filter(pk=user.pk).update(is_staff=True, is_superuser=True)
            if role:
                UserRole.objects.create(user=user, role=Role.objects.get(name=role))
            AdminMFADevice.objects.create(user=user, encrypted_secret=encrypt_secret(new_secret()), enabled=True)
        user = User.objects.get(pk=user.pk)
        return pair(user, issue_privileged_tokens(user, AdminMFADevice.objects.get(user=user)))

    def pair(user, refresh):
        return {"id": user.pk, "access": str(refresh.access_token), "refresh": str(refresh)}

    seller, _brand, customer = shared_accounts() if not scaled() else shared_from_scaled()
    result = {
        "admin": privileged("bench-admin@example.test", superuser=True),
        "analyst": privileged("bench-analyst@example.test", superuser=False, role="analytics_manager"),
        "deep_seller": pair(*(lambda u: (u, issue_user_tokens(u)))(User.objects.get(pk=seller))),
        "deep_customer": pair(*(lambda u: (u, issue_user_tokens(u)))(User.objects.get(pk=customer))),
    }
    shops = User.objects.filter(pk__in=Seller.objects.exclude(user_id=seller).order_by("-pk").values("user_id")[:sellers])
    result["sellers"] = [pair(u, issue_user_tokens(u)) for u in shops]
    buyers = User.objects.filter(is_seller=False, is_staff=False, email__startswith="print-buyer-").exclude(pk=customer).order_by("-pk")[:customers]
    result["customers"] = [pair(u, issue_user_tokens(u)) for u in buyers]
    products = apps.get_model("products.Product").objects.order_by("-pk")
    result["products"] = list(products.values_list("pk", flat=True)[:2000])
    # Several units of these exist, so repeated synthetic checkouts do not sell out.
    result["stocked_products"] = list(
        apps.get_model("inventory.Stock").objects.filter(quantity__gte=20, product__status="approved", product__is_active=True)
        .order_by("-product_id").values_list("product_id", flat=True)[:1000])
    result["categories"] = list(apps.get_model("products.Category").objects.filter(parent__isnull=False).order_by("pk").values_list("pk", flat=True))
    path = os.path.join(os.environ.get("BENCH_OUT", "/out"), f"tokens-{guard()}.json")
    with open(path, "w") as handle:
        json.dump(result, handle)
    os.chmod(path, 0o644)
    return {"file": path, "customers": len(result["customers"]), "sellers": len(result["sellers"]), "stocked_products": len(result["stocked_products"])}


def scaled():
    return apps.get_model("orders.Order").objects.filter(pk__gt=OFFSET).exists()


def shared_from_scaled():
    orders = apps.get_model("orders.Order").objects
    seller = apps.get_model("accounts.Seller").objects.order_by("pk").values_list("user_id", flat=True)[0]
    # In a scaled database only the shared customer kept a base key and owns copied orders.
    customer = orders.filter(pk__gt=OFFSET, user_id__lt=OFFSET).order_by("user_id").values_list("user_id", flat=True)[0]
    return seller, None, customer


# --- verification ----------------------------------------------------------------------

def verify(reconcile=True):
    from apps.settlements.reconciliation import reconciliation_report

    checks, counts, spread = {}, {}, {}
    with connection.cursor() as c:
        def number(sql):
            c.execute(sql)
            return c.fetchone()[0]

        for model in [*COPIED, *(apps.get_model(x) for x in (
                "products.Category", "products.CategoryTranslation", "inventory.Warehouse", "discounts.Discount", "observability.RequestLog",
                "observability.SystemHealthSnapshot", "mediaopt.ImageJob"))]:
            counts[model._meta.label] = number(f"SELECT count(*) FROM {quote(model._meta.db_table)}")
        orders, items = table("orders.Order"), table("orders.OrderItem")
        stock, movement = table("inventory.Stock"), table("inventory.StockMovement")
        checks["order_total_mismatches"] = number(f"SELECT count(*) FROM {orders} WHERE total_amount <> subtotal - discount_amount + shipping_cost + tax_amount")
        checks["order_subtotal_mismatches"] = number(f"""
            SELECT count(*) FROM {orders} o LEFT JOIN (SELECT order_id, sum(total_price) s FROM {items} GROUP BY 1) i ON i.order_id = o.id
            WHERE o.subtotal IS DISTINCT FROM i.s""")
        checks["stock_movement_mismatches"] = number(f"""
            SELECT count(*) FROM {stock} s LEFT JOIN (SELECT product_id, warehouse_id, sum(quantity) q FROM {movement} GROUP BY 1, 2) m USING (product_id, warehouse_id)
            WHERE s.quantity IS DISTINCT FROM m.q""")
        checks["captured_orders_without_one_success"] = number(f"""
            SELECT count(*) FROM {orders} o WHERE o.payment_status = 'paid'
              AND (SELECT count(*) FROM {table('payments.Payment')} p WHERE p.order_id = o.id AND p.status = 'success') <> 1""")
        checks["future_orders"] = number(f"SELECT count(*) FROM {orders} WHERE created_at > now()")

        def distribution(name, sql):
            c.execute(f"SELECT min(n), percentile_disc(0.5) WITHIN GROUP (ORDER BY n), percentile_disc(0.95) WITHIN GROUP (ORDER BY n), max(n), count(*) FROM ({sql}) d")
            spread[name] = dict(zip(("min", "median", "p95", "max", "groups"), c.fetchone(), strict=True))

        distribution("orders_per_seller", f"SELECT count(*) n FROM {table('orders.SellerOrderFulfillment')} GROUP BY seller_id")
        distribution("products_per_seller", f"SELECT count(*) n FROM {table('products.Product')} GROUP BY seller_id")
        distribution("orders_per_customer", f"SELECT count(*) n FROM {orders} GROUP BY user_id")
        distribution("items_per_order", f"SELECT count(*) n FROM {items} GROUP BY order_id")
        distribution("products_per_category", f"SELECT count(*) n FROM {table('products.Product')} GROUP BY category_id")
        c.execute(f"SELECT status, count(*) FROM {orders} GROUP BY 1 ORDER BY 1")
        spread["orders_by_status"] = dict(c.fetchall())
        size = number("SELECT pg_database_size(current_database())")
    report = {"database": guard(), "bytes": size, "rows": counts, "distribution": spread, "checks": checks}
    if reconcile:
        started = time.monotonic()
        audit = reconciliation_report()
        checks["reconciliation_findings"] = audit["total_findings"]
        report["reconciliation_seconds"] = round(time.monotonic() - started, 2)
    report["consistent"] = not any(checks.values())
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("augment")
    sub.add_parser("scale").add_argument("--factor", type=int, required=True)
    sub.add_parser("request-logs").add_argument("--rows", type=int, required=True)
    sub.add_parser("identities")
    sub.add_parser("verify").add_argument("--skip-reconciliation", action="store_true")
    options = parser.parse_args()
    guard()
    started = timezone.now()
    result = {
        "augment": augment,
        "scale": lambda: scale(options.factor),
        "request-logs": lambda: request_logs(options.rows),
        "identities": identities,
        "verify": lambda: verify(not options.skip_reconciliation),
    }[options.command]()
    print(json.dumps({"command": options.command, "seconds": round((timezone.now() - started).total_seconds(), 1), "result": result}, indent=2, default=str))
    if options.command == "verify" and not result["consistent"]:
        sys.exit("The dataset is inconsistent. Do not benchmark it.")


if __name__ == "__main__":
    main()
