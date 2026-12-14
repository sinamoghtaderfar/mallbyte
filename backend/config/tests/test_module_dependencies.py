"""ARCH-006: imports between backend apps follow the context layers; known debt may only shrink."""
import ast
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from config.module_layers import APP_CONTEXT, allowed

APPS_DIR = Path(settings.BASE_DIR) / "apps"

# (importing app, imported app, "module" or "local") that break the layers today.
# Remove an entry when the import is gone; never add one.
KNOWN_VIOLATIONS = frozenset({
    ("accounts", "inventory", "module"),
    ("accounts", "orders", "module"),
    ("accounts", "payments", "local"),
    ("accounts", "products", "module"),
    ("accounts", "returns", "module"),
    ("accounts", "reviews", "module"),
    ("accounts", "settlements", "local"),
    ("accounts", "settlements", "module"),
    ("accounts", "shipping", "module"),
    ("accounts", "support", "module"),
    ("content", "observability", "module"),
    ("localization", "observability", "module"),
    ("mediaopt", "observability", "local"),
    ("products", "inventory", "module"),
    ("rbac", "orders", "module"),
    ("rbac", "products", "module"),
    ("rbac", "support", "module"),
    ("settlements", "analytics", "module"),
    ("settlements", "returns", "module"),
    ("support", "analytics", "module"),
})


def imported_apps(node):
    if isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
        names = [node.module]
    elif isinstance(node, ast.Import):
        names = [alias.name for alias in node.names]
    else:
        return []
    return [name.split(".")[1] for name in names if name.startswith("apps.") and name.count(".") >= 1]


def scan():
    found = set()
    for path in APPS_DIR.rglob("*.py"):
        relative = path.relative_to(APPS_DIR)
        source_app = relative.parts[0]
        if source_app not in APP_CONTEXT or "migrations" in relative.parts:
            continue
        if any(part.startswith("test") for part in relative.parts):
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        module_level = set(map(id, tree.body))
        for node in ast.walk(tree):
            for target_app in imported_apps(node):
                if target_app in APP_CONTEXT and target_app != source_app and not allowed(source_app, target_app):
                    found.add((source_app, target_app, "module" if id(node) in module_level else "local"))
    return found


class ModuleDependencyTests(SimpleTestCase):
    def test_every_app_has_a_context(self):
        apps = {path.name for path in APPS_DIR.iterdir() if (path / "__init__.py").exists()}
        self.assertEqual(apps - set(APP_CONTEXT), set())

    def test_no_new_layer_violations(self):
        self.assertEqual(sorted(scan() - KNOWN_VIOLATIONS), [], "New cross-context import; see ADR-0105.")

    def test_known_violations_only_shrink(self):
        self.assertEqual(sorted(KNOWN_VIOLATIONS - scan()), [], "Remove fixed entries from KNOWN_VIOLATIONS.")
