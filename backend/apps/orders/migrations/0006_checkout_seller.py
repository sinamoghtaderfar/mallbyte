"""Keep unknown history unknown, including inserts by older writers."""
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("orders", "0005_checkout_integrity"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="orderitem",
            name="checkout_seller",
            field=models.ForeignKey(
                editable=False, null=True, on_delete=django.db.models.deletion.PROTECT,
                related_name="+", to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.RunSQL(
            """
            CREATE FUNCTION orders_guard_checkout_seller() RETURNS trigger
            LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'Checkout seller is immutable' USING ERRCODE = '23514';
            END;
            $$;
            CREATE TRIGGER orders_checkout_seller_immutable
            BEFORE UPDATE OF checkout_seller_id ON orders_orderitem
            FOR EACH ROW WHEN (OLD.checkout_seller_id IS DISTINCT FROM NEW.checkout_seller_id)
            EXECUTE FUNCTION orders_guard_checkout_seller();
            """,
            """
            DROP TRIGGER orders_checkout_seller_immutable ON orders_orderitem;
            DROP FUNCTION orders_guard_checkout_seller();
            """,
        ),
    ]
