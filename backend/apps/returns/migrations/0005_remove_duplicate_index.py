from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("returns", "0004_return_inventory_restoration")]

    operations = [
        RemoveIndexConcurrently(model_name="returnrequest", name="return_order_idx"),
    ]
