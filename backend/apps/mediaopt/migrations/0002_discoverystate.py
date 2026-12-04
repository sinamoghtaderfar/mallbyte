from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("mediaopt", "0001_initial")]
    operations = [
        migrations.CreateModel(
            name="DiscoveryState",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("cursors", models.JSONField(default=dict)),
                ("next_profile", models.PositiveSmallIntegerField(default=0)),
                ("rescan_after", models.DateTimeField(null=True)),
                ("last_success", models.DateTimeField(null=True)),
                ("last_registered", models.PositiveSmallIntegerField(default=0)),
                ("backlog_paused", models.BooleanField(default=False)),
            ],
        ),
    ]
