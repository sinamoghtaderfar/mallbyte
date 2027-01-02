from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("payments", "0003_verified_gateway_reference_unique")]

    operations = [
        RemoveIndexConcurrently(model_name="payment", name="payments_pa_payment_a0847d_idx"),
    ]
