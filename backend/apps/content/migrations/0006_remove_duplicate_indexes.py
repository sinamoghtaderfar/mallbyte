from django.contrib.postgres.operations import RemoveIndexConcurrently
from django.db import migrations


class Migration(migrations.Migration):
    """Each index repeats one that a unique field or constraint, db_index or a foreign key creates anyway."""

    # CONCURRENTLY does not block reads or writes, but cannot run inside a transaction.
    atomic = False

    dependencies = [("content", "0005_content_translations")]

    operations = [
        RemoveIndexConcurrently(model_name="contentpage", name="content_con_slug_06b9a6_idx"),
        RemoveIndexConcurrently(model_name="faqcategory", name="content_faq_slug_5ca6ff_idx"),
        RemoveIndexConcurrently(model_name="navigationmenu", name="content_nav_slug_e4c949_idx"),
        RemoveIndexConcurrently(model_name="navigationitem", name="content_nav_page_id_73805a_idx"),
    ]
