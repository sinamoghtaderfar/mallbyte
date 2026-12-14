import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[1]


class DeploymentAndBackupPortabilityTests(unittest.TestCase):
    def test_deploy_smoke_follows_auth_redirect_and_accepts_only_final_200(self):
        workflow = (REPO_ROOT / ".github" / "workflows" / "deploy.yml").read_text(encoding="utf-8")
        self.assertIn("--location", workflow)
        self.assertIn("--header 'Accept-Language: en'", workflow)
        self.assertIn("test \"$auth_status\" = 200", workflow)
        self.assertIn("grep -Eiq '^location: /en/auth", workflow)

    @unittest.skipUnless(shutil.which("sha256sum"), "sha256sum is required")
    @unittest.skipUnless(shutil.which("bash"), "bash is required")
    def test_checksum_manifest_remains_valid_after_relocation(self):
        with tempfile.TemporaryDirectory() as original_tmp, tempfile.TemporaryDirectory() as moved_tmp:
            original_dir = Path(original_tmp)
            moved_dir = Path(moved_tmp)
            backup_name = "mallbyte-staging.dump"
            backup = original_dir / backup_name
            backup.write_bytes(b"disposable backup payload")

            subprocess.run([
                "bash", "-c",
                'cd "$1" && sha256sum "$(basename -- "$2")" > "$(basename -- "$2").sha256"',
                "bash", str(original_dir), str(backup),
            ], check=True)

            (moved_dir / backup_name).write_bytes(backup.read_bytes())
            (moved_dir / f"{backup_name}.sha256").write_bytes((original_dir / f"{backup_name}.sha256").read_bytes())

            subprocess.run([
                "bash", "-c",
                'cd "$1" && sha256sum -c "$(basename -- "$2").sha256"',
                "bash", str(moved_dir), backup_name,
            ], check=True)

    def test_backup_script_uses_relative_manifest_names(self):
        backup_script = (REPO_ROOT / "backend" / "ops" / "postgres-backup.sh").read_text(encoding="utf-8")
        restore_script = (REPO_ROOT / "backend" / "ops" / "postgres-restore-staging.sh").read_text(encoding="utf-8")
        self.assertIn('sha256sum "$(basename -- "$target")"', backup_script)
        self.assertIn('(cd "$(dirname "$BACKUP_FILE")" && sha256sum -c "$(basename "$BACKUP_FILE").sha256")', restore_script)


if __name__ == "__main__":
    unittest.main()
