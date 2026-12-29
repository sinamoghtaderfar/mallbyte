from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """Each index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("analytics", "0003_marketplacedemorun")]

    operations = [
        RemoveIndexConcurrently(model_name="analyticsreportschedule", name="analytics_a_frequen_b16844_idx"),
        RemoveIndexConcurrently(model_name="analyticsreportschedule", name="analytics_a_period_1f1054_idx"),
        RemoveIndexConcurrently(model_name="analyticsgeneratedreport", name="analytics_a_status_48781d_idx"),
        RemoveIndexConcurrently(model_name="analyticsgeneratedreport", name="analytics_a_report__79a202_idx"),
        RemoveIndexConcurrently(model_name="analyticsgeneratedreport", name="analytics_a_period_d8e15b_idx"),
    ]
