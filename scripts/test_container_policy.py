"""Check rendered remote application roles without reading credentials or starting containers."""
from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]


class RemotePolicyTests(unittest.TestCase):
    def test_gateway_image_is_fixed_and_shared_with_smoke_tests(self):
        images = set()
        for path in ("backend/compose.staging.yaml", "backend/compose.production.yaml",
                     "backend/deploy/nginx/check-response-compression.sh", "backend/deploy/nginx/check-upstream-recovery.sh",
                     ".github/workflows/production-gateway-ci.yml"):
            image = re.search(r"nginx:[^\s]+", (ROOT / path).read_text()).group()
            with self.subTest(path=path):
                self.assertRegex(image, r"^nginx:\d+\.\d+\.\d+-alpine@sha256:[0-9a-f]{64}$")
            images.add(image)
        self.assertEqual(len(images), 1)

    def test_remote_roles_restrict_privileges(self):
        import json
        import shutil
        import subprocess
        import tempfile

        for target in ("staging", "production"):
            with tempfile.TemporaryDirectory() as work:
                source = ROOT / "backend" / f"compose.{target}.yaml"
                shutil.copyfile(source, Path(work) / source.name)
                shutil.copyfile(source.with_name(f".env.{target}.example"), Path(work) / f".env.{target}")
                output = subprocess.check_output(
                    ["docker", "compose", "-f", source.name, "config", "--format", "json"], cwd=work,
                )
                roles = json.loads(output)["services"]
                for name in ("web", "celery_worker", "celery_beat", "gateway"):
                    with self.subTest(target=target, role=name):
                        role = roles[name]
                        self.assertEqual(role.get("cap_drop"), ["ALL"])
                        self.assertIn("no-new-privileges:true", role["security_opt"])
                        self.assertEqual(role["user"], "101:101" if name == "gateway" else "1000:1000")
                        self.assertTrue(role["read_only"])
                        self.assertTrue(any(item.startswith("/tmp:") for item in role["tmpfs"]))
