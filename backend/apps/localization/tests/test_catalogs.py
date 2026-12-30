"""Backend message catalogs stay complete, compiled and placeholder-safe."""

import gettext
import tempfile
from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.core.management import call_command
from django.test import SimpleTestCase

from apps.localization.catalogs import catalog_paths, placeholders, read_po, render_po, sync_app
from apps.localization.management.commands.localization_catalogs import app_directories


class CommittedCatalogTests(SimpleTestCase):
    def test_every_app_catalog_is_current_complete_and_compiled(self):
        # Fails when a string was added or changed without running `manage.py localization_catalogs`
        # and translating it, or when a translation drops or invents a placeholder.
        call_command("localization_catalogs", "--check")

    def test_django_loads_every_catalog(self):
        # Django finds the folders of installed apps. A helper package needs an entry in LOCALE_PATHS.
        loaded = {Path(config.path) / "locale" for config in apps.get_app_configs()} | set(map(Path, settings.LOCALE_PATHS))
        self.assertEqual({app / "locale" for app in app_directories() if (app / "locale").is_dir()} - loaded, set())


class CatalogToolTests(SimpleTestCase):
    def make_app(self, root: Path, source: str) -> Path:
        app = root / "apps" / "sample"
        app.mkdir(parents=True)
        (app / "__init__.py").write_text("", encoding="utf-8")
        (app / "views.py").write_text(source, encoding="utf-8")
        return app

    def test_extracts_marked_strings_and_compiles_translations(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self.make_app(Path(tmp), (
                "from django.utils.translation import gettext as _, ngettext, gettext_noop as N_\n"
                "A = _('Order %(number)s was cancelled.')\n"
                "B = ngettext('%(count)s item', '%(count)s items', 2)\n"
                "C = N_('Queued text.')\n"
                "D = 'Not marked'\n"
            ))
            report = sync_app(app, check=False)
            self.assertEqual(len([label for label in report.untranslated if label.startswith("sample/fa")]), 3)

            po_path, mo_path = catalog_paths(app, "fa")
            messages = read_po(po_path)
            self.assertEqual({key[1] for key in messages}, {"Order %(number)s was cancelled.", "%(count)s item", "Queued text."})
            messages[(None, "Order %(number)s was cancelled.")].msgstr = ["سفارش %(number)s لغو شد."]
            messages[(None, "%(count)s item")].msgstr = ["%(count)s کالا", "%(count)s کالا"]
            messages[(None, "Queued text.")].msgstr = ["متن در صف."]
            po_path.write_text(render_po(list(messages.values()), "fa"), encoding="utf-8")
            sync_app(app, check=False)

            with mo_path.open("rb") as handle:
                catalog = gettext.GNUTranslations(handle)
            self.assertEqual(catalog.gettext("Order %(number)s was cancelled.") % {"number": "MB-1"}, "سفارش MB-1 لغو شد.")
            self.assertEqual(catalog.ngettext("%(count)s item", "%(count)s items", 3) % {"count": 3}, "3 کالا")
            self.assertTrue(sync_app(app, check=True).stale == [])

    def test_reports_placeholder_mismatches(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self.make_app(Path(tmp), "from django.utils.translation import gettext as _\nA = _('Hello {name}')\n")
            sync_app(app, check=False)
            po_path, _mo = catalog_paths(app, "de")
            messages = read_po(po_path)
            messages[(None, "Hello {name}")].msgstr = ["Hallo {nmae}"]
            po_path.write_text(render_po(list(messages.values()), "de"), encoding="utf-8")
            report = sync_app(app, check=True)
            self.assertTrue(any("Hello {name}" in label for label in report.placeholder_errors))

    def test_placeholder_parser(self):
        self.assertEqual(placeholders("%(a)s and {b} and %d"), sorted(["%(a)s", "{b}", "%d"]))
