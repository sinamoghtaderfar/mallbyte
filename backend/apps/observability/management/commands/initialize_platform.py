"""Serialize migrations, observability and analytics setup, media policy and remote static collection."""
from contextlib import suppress

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import Error, connection

from apps.mediaopt.runtime import reconcile_schedules


class Command(BaseCommand):
    help = "Apply migrations and observability defaults under a PostgreSQL deployment lock."

    def add_arguments(self, parser):
        parser.add_argument("--remote", action="store_true", help="Also check deployment settings and collect static assets.")

    def handle(self, *args, **options):
        if connection.vendor != "postgresql":
            raise CommandError("Initialization requires PostgreSQL.")
        lock = connection.copy(alias="platform_initialization_lock")
        acquired = False
        try:
            with lock.cursor() as cursor:
                cursor.execute("SELECT pg_try_advisory_lock(746925134)")
                acquired = cursor.fetchone()[0]
            if not acquired:
                raise CommandError("Another initialization owns this database. Wait for it to finish.")
            if options["remote"]:
                call_command("check", deploy=True, fail_level="ERROR")
            call_command("migrate", interactive=False)
            call_command("setup_observability_scheduler")
            # Report schedules and abandoned-job recovery depend on this dispatcher (ARCH-008).
            call_command("setup_analytics_report_scheduler")
            reconcile_schedules()
            if options["remote"]:
                call_command("collectstatic", interactive=False)
        finally:
            if acquired:
                # PostgreSQL ends a closed session a moment later, and until then the next run would find the lock.
                # A session that is gone holds none.
                with suppress(Error), lock.cursor() as cursor:
                    cursor.execute("SELECT pg_advisory_unlock(746925134)")
            lock.close()
