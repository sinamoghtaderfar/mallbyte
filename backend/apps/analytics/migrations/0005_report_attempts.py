from django.db import migrations, models


class Migration(migrations.Migration):
    """The default stays in the database, so releases without this field can still create reports."""

    dependencies = [("analytics", "0004_remove_duplicate_indexes")]

    operations = [
        migrations.AddField(
            model_name="analyticsgeneratedreport",
            name="attempts",
            field=models.PositiveSmallIntegerField(db_default=0, default=0),
        ),
    ]
