import os
import subprocess
import sys

from django.conf import settings
from django.test import SimpleTestCase


class RouteStartupTests(SimpleTestCase):
    def test_staff_list_does_not_load_spreadsheet_libraries(self):
        # Use a new interpreter. Other tests may have already exported a workbook.
        result = subprocess.run(
            [sys.executable, "-c", """
import django
import sys
from django.urls import resolve

django.setup()
resolve('/api/inventory/stocks/')
print(','.join(name for name in ('pandas', 'openpyxl') if name in sys.modules))
"""],
            cwd=settings.BASE_DIR,
            env={**os.environ, "DJANGO_SETTINGS_MODULE": "config.settings.base"},
            capture_output=True, text=True, timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stderr[-500:])
        self.assertEqual(result.stdout.strip(), "")
