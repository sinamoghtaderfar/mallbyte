"""Persist the short search fields and weighted vectors, one rewrite per table."""

from django.contrib.postgres.search import SearchVector, SearchVectorField
from django.db import migrations, models

from apps.localization.search import SearchFold

# PostgreSQL evaluates each expression from the source columns. Generated
# columns cannot refer to other generated columns. Keep 0014's expression
# indexes for old readers during rollout.
TABLES = {
    "brand": ("name_folded", "search_vector"),
    "product": ("name_folded", "sku_folded", "search_vector"),
    "producttranslation": ("name_folded", "search_vector"),
}


def field_for(model_name, name):
    if name != "search_vector":
        return models.GeneratedField(
            expression=SearchFold(name.removesuffix("_folded")),
            output_field=models.TextField(), db_persist=True,
        )
    weight = "B" if model_name == "brand" else "A"
    vector = SearchVector(SearchFold("name"), weight=weight, config="simple")
    if model_name == "product":
        vector += SearchVector(SearchFold("sku"), weight="A", config="simple")
    return models.GeneratedField(expression=vector, output_field=SearchVectorField(), db_persist=True)


def add_columns(apps, schema_editor):
    # Compile Django's historical field definitions together. Separate
    # AddField statements would rewrite the largest table three times.
    quote = schema_editor.quote_name
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm')")
        trigram = cursor.fetchone()[0]
    for model_name, names in TABLES.items():
        model = apps.get_model("products", model_name)
        table = model._meta.db_table
        definitions, params = [], []
        for name in names:
            field = model._meta.get_field(name)
            sql, values = schema_editor.column_sql(model, field)
            definitions.append(f"ADD COLUMN {quote(name)} {sql}")
            params.extend(values)
        schema_editor.execute(f"ALTER TABLE {quote(table)} " + ", ".join(definitions), params)
        if trigram:
            for name in names:
                if name.endswith("_folded"):
                    index = quote(f"{table}_{name}_trgm")
                    schema_editor.execute(f"CREATE INDEX {index} ON {quote(table)} USING gin ({quote(name)} gin_trgm_ops)")


def remove_columns(apps, schema_editor):
    # PostgreSQL drops each dependent index with its generated column.
    quote = schema_editor.quote_name
    for model_name, names in TABLES.items():
        table = apps.get_model("products", model_name)._meta.db_table
        clauses = ", ".join(f"DROP COLUMN {quote(name)}" for name in names)
        schema_editor.execute(f"ALTER TABLE {quote(table)} {clauses}")


class Migration(migrations.Migration):
    dependencies = [("products", "0014_catalog_search_indexes")]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.AddField(model_name=model_name, name=name, field=field_for(model_name, name))
                for model_name, names in TABLES.items()
                for name in names
            ],
        ),
        migrations.RunPython(add_columns, remove_columns),
    ]
