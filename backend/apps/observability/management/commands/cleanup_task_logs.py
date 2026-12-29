"""Preview or apply the retention of the Celery task log."""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.observability.task_log_retention import cleanup_task_logs, report


class Command(BaseCommand):
    help = "Delete old rows of the Celery task log. Use --dry-run to see what a run would delete."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Only read and report.")
        parser.add_argument("--success-days", type=int, help="Preview another period for successful tasks. Needs --dry-run.")
        parser.add_argument("--failure-days", type=int, help="Preview another period for failed tasks. Needs --dry-run.")

    def handle(self, *args, **options):
        periods = {"success_days": options["success_days"], "failure_days": options["failure_days"]}
        try:
            if options["dry_run"]:
                return self.show(report(**periods))
            if any(days is not None for days in periods.values()):
                raise CommandError("Other periods can only be previewed with --dry-run. Deletion uses the settings.")
            if not settings.OBSERVABILITY_TASK_LOG_RETENTION_ENABLED:
                raise CommandError("Retention is off. Set OBSERVABILITY_TASK_LOG_RETENTION_ENABLED=true to delete rows.")
            result = cleanup_task_logs()
        except ValueError as exc:
            raise CommandError(str(exc)) from exc
        if result["status"] != "completed":
            raise CommandError(f"Stopped, a run is {result['status']}. This one deleted {result['success'] + result['failure']} rows.")
        for key, value in result.items():
            self.stdout.write(f"{key}: {value}")

    def show(self, result):
        self.stdout.write(f"Retention is {'on' if result['enabled'] else 'off'}. This dry run deletes nothing.")
        self.stdout.write(f"{'status':<9}{'period':>9}{'rows':>12}{'expired':>12}{'batches':>9}  oldest")
        for row in result["statuses"]:
            period = f"{row['days']} days" if row["days"] else "kept"
            oldest = f"{row['oldest']:%Y-%m-%d}" if row["oldest"] else "-"
            self.stdout.write(f"{row['status']:<9}{period:>9}{row['rows']:>12}{row['expired']:>12}{row['batches']:>9}  {oldest}")
        self.stdout.write(f"Kept rows of financial audit tasks: {result['protected']}")
        self.stdout.write(f"Kept rows without an end time: {result['without_end']}")
        total = sum(row["expired"] for row in result["statuses"])
        self.stdout.write(f"A run now would delete {total} rows.")
