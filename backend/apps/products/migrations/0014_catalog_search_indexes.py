"""Folded search columns and optional trigram indexes for catalog search.

``description_folded`` (products and product translations) is a stored generated
column holding the folded description, so index rechecks compare stored text
instead of folding long descriptions row by row. Adding it rewrites both tables
once; existing rows are folded by PostgreSQL during the migration.

Search works without the trigram indexes. When the pg_trgm extension is installed, or
can be installed by the migrating role (it is a trusted extension since
PostgreSQL 13), GIN trigram indexes are created on exactly the folded
expressions that ``apps.localization.search.SearchFold`` generates, so
substring searches on product names, descriptions, SKUs, brand names and
published translations can use them. If the extension is unavailable the
migration records nothing and changes nothing.

The folding constants are frozen here on purpose: changing the folding rules
needs a new migration that recreates these indexes.
"""

from django.db import DatabaseError, migrations, models, transaction

import apps.localization.search

TRANSLATE_FROM = '\u064a\u0649\u0626\u0643\u0623\u0625\u0622\u0671\u0629\u06c0\u0624\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u0130I\u0131\xc7\xe7\u015e\u015f\u011e\u011f\xc4\xe4\xd6\xf6\xdc\xfc\u1e9e\xc2\xe2\xce\xee\xdb\xfb\xc9\xe9\xc8\xe8\xca\xea\xc1\xe1\xc0\xe0\xd3\xf3\xda\xfa\xcd\xed\xd1\xf1\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670\u0640\u200c\u200d\u0307'
TRANSLATE_TO = '\u06cc\u06cc\u06cc\u06a9\u0627\u0627\u0627\u0627\u0647\u0647\u064801234567890123456789iiiccssggaaoouu\xdfaaiiuueeeeeeaaaaoouuiinn'

# (index, table, column, folded): short columns are folded in the index expression,
# descriptions are indexed through their stored folded copy.
INDEXES = (
    ("products_product_name_fold_trgm", "products_product", "name", False),
    ("products_product_desc_fold_trgm", "products_product", "description_folded", True),
    ("products_product_sku_fold_trgm", "products_product", "sku", False),
    ("products_brand_name_fold_trgm", "products_brand", "name", False),
    ("products_prodtr_name_fold_trgm", "products_producttranslation", "name", False),
    ("products_prodtr_desc_fold_trgm", "products_producttranslation", "description_folded", True),
)


def _literal(value):
    return "'" + value.replace("'", "''") + "'"


def fold_sql(column, quote):
    return (
        f"replace(lower(translate({quote(column)}, {_literal(TRANSLATE_FROM)}, {_literal(TRANSLATE_TO)})), "
        f"{_literal('ß')}, {_literal('ss')})"
    )


def trigram_available(schema_editor):
    connection = schema_editor.connection
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'")
        if cursor.fetchone() is not None:
            return True
        try:
            with transaction.atomic(using=connection.alias):
                cursor.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
        except DatabaseError:
            return False
    return True


def create_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql" or not trigram_available(schema_editor):
        return
    quote = schema_editor.connection.ops.quote_name
    with schema_editor.connection.cursor() as cursor:
        for name, table, column, folded in INDEXES:
            expression = quote(column) if folded else f"({fold_sql(column, quote)})"
            cursor.execute(
                f"CREATE INDEX IF NOT EXISTS {quote(name)} ON {quote(table)} "
                f"USING gin ({expression} gin_trgm_ops)"
            )


def drop_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    quote = schema_editor.connection.ops.quote_name
    with schema_editor.connection.cursor() as cursor:
        for name, *_rest in INDEXES:
            cursor.execute(f"DROP INDEX IF EXISTS {quote(name)}")


class Migration(migrations.Migration):
    dependencies = [
        ("products", "0013_catalog_translations"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="description_folded",
            field=models.GeneratedField(
                db_persist=True, expression=apps.localization.search.SearchFold("description"), output_field=models.TextField(),
            ),
        ),
        migrations.AddField(
            model_name="producttranslation",
            name="description_folded",
            field=models.GeneratedField(
                db_persist=True, expression=apps.localization.search.SearchFold("description"), output_field=models.TextField(),
            ),
        ),
        migrations.RunPython(create_indexes, drop_indexes, elidable=False),
    ]
