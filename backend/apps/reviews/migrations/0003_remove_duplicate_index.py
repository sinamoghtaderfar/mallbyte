from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """The index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("reviews", "0002_productreviewvote")]

    operations = [
        RemoveIndexConcurrently(model_name="productreview", name="reviews_pro_is_veri_29ea6c_idx"),
    ]
