"""PERF-16: no table holds the same index twice; known copies may only shrink."""
from django.db import connection
from django.test import TestCase

# (table, indexes with the same definition) that still exist because open migrations of the same
# apps come first. Remove an entry when the copy is gone; never add one.
KNOWN_COPIES = frozenset({
    ("orders_order", ("orders_orde_order_n_f3ada5_idx", "orders_order_order_number_key")),
    ("orders_sellerorderfulfillment", ("orders_sell_order_i_e5fd49_idx", "unique_order_seller_fulfillment")),
    ("products_product", ("products_pr_slug_3edc0c_idx", "products_product_slug_key")),
})

# Uniqueness is not compared: a unique index serves every query that a plain one with the same columns serves.
SAME_DEFINITION = """
    SELECT t.relname::text, array_agg(c.relname::text ORDER BY c.relname)
    FROM pg_index x
    JOIN pg_class c ON c.oid = x.indexrelid
    JOIN pg_class t ON t.oid = x.indrelid
    WHERE t.relnamespace = current_schema()::regnamespace
    GROUP BY t.relname, c.relam, x.indkey::text, x.indnkeyatts, x.indclass::text, x.indcollation::text, x.indoption::text,
             pg_get_expr(x.indpred, x.indrelid), pg_get_expr(x.indexprs, x.indrelid), c.reloptions
    HAVING count(*) > 1
"""


class DatabaseIndexTests(TestCase):
    maxDiff = None

    def copies(self):
        with connection.cursor() as cursor:
            cursor.execute(SAME_DEFINITION)
            return {(table, tuple(names)) for table, names in cursor.fetchall()}

    def test_no_table_holds_an_index_twice(self):
        self.assertEqual(
            sorted(self.copies() - KNOWN_COPIES), [],
            "unique=True, db_index=True, a unique constraint and a foreign key create an index already; remove the entry from Meta.indexes.",
        )

    def test_known_copies_only_shrink(self):
        self.assertEqual(sorted(KNOWN_COPIES - self.copies()), [], "Remove fixed entries from KNOWN_COPIES.")
