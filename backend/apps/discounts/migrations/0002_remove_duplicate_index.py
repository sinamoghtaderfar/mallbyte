from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("discounts", "0001_initial")]

    operations = [
        RemoveIndexConcurrently(model_name="discount", name="discounts_d_code_3a970a_idx"),
    ]
