from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """Each index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("inventory", "0006_protect_product_history")]

    operations = [
        RemoveIndexConcurrently(model_name="warehouse", name="inventory_w_code_2cdc02_idx"),
        RemoveIndexConcurrently(model_name="stock", name="inventory_s_product_112b63_idx"),
        RemoveIndexConcurrently(model_name="stock", name="inventory_s_warehou_ecb923_idx"),
        RemoveIndexConcurrently(model_name="stocktransfer", name="inventory_s_product_5b102b_idx"),
    ]
