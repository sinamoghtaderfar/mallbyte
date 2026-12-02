from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0021_seller_offboarding")]
    operations = [
        migrations.AlterField(
            model_name="sellerexitcase", name="stage",
            field=models.CharField(
                choices=[("requested", "Requested"), ("restricted", "Sales restricted"),
                         ("completed", "Offboarded"), ("readmitted", "Subsequent application approved"),
                         ("cancelled", "Cancelled")],
                db_index=True, default="requested", max_length=16,
            ),
        ),
        migrations.RemoveConstraint(model_name="sellerexitcase", name="one_non_cancelled_seller_exit"),
        migrations.AddConstraint(
            model_name="sellerexitcase",
            constraint=models.UniqueConstraint(fields=["seller"], condition=models.Q(stage__in=["requested", "restricted", "completed"]),
                                               name="one_current_seller_exit"),
        ),
    ]
