from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("shipping", "0002_shipment_seller_fulfillment")]

    operations = [
        RemoveIndexConcurrently(model_name="shipment", name="shipping_sh_shipmen_33cb73_idx"),
    ]
