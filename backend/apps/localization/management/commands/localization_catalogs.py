"""Synchronize backend gettext catalogs (see apps/localization/catalogs.py)."""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.localization.catalogs import sync_app


def app_directories():
    apps_root = Path(settings.BASE_DIR) / "apps"
    return sorted(path for path in apps_root.iterdir() if (path / "__init__.py").exists())


class Command(BaseCommand):
    help = "Extract backend strings into per-app django.po files and compile django.mo files."

    def add_arguments(self, parser):
        parser.add_argument("--check", action="store_true", help="Fail if any catalog is stale or incomplete.")
        parser.add_argument("--app", action="append", help="Limit to these app directory names.")

    def handle(self, *args, check=False, app=None, **options):
        problems = []
        for app_dir in app_directories():
            if app and app_dir.name not in app:
                continue
            report = sync_app(app_dir, check=check)
            problems += [f"stale catalog: {name}" for name in report.stale] if check else []
            problems += [f"untranslated: {label}" for label in report.untranslated]
            problems += [f"placeholder mismatch: {label}" for label in report.placeholder_errors]
        for problem in problems:
            self.stderr.write(problem)
        if check and problems:
            raise CommandError(f"{len(problems)} catalog problem(s). Run `manage.py localization_catalogs`.")
        self.stdout.write(self.style.SUCCESS("Catalogs are up to date." if check else "Catalogs written."))
