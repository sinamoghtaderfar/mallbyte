"""Pure Python, offline tests for host runner. No Docker invocation occurs."""
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("obs_quality_host_runner", Path(__file__).with_name("host_runner.py"))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class HostRunnerSafetyTests(TestCase):
    def test_allowlist_excludes_redis_and_web(self):
        self.assertEqual(runner.SAFE_TARGETS, {"celery_worker", "celery_beat"})
        self.assertNotIn("redis", runner.SAFE_TARGETS)
        self.assertNotIn("web", runner.SAFE_TARGETS)

    def test_dry_run_never_executes_restart(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text("# synthetic")
            with patch.object(runner, "bridge", return_value={"pending": []}) as bridge, \
                 patch.object(runner, "call") as call, \
                 patch.object(runner.shutil, "which", return_value="/usr/bin/docker"), \
                 patch.object(runner, "ROOT", root), \
                 patch.object(runner, "Path", side_effect=lambda _: SimpleNamespace(exists=lambda: False)), \
                 patch("sys.argv", ["host_runner.py", "--environment", "staging", "--dry-run"]):
                runner.main()
            bridge.assert_called_once_with("peek", environment="staging")
            call.assert_not_called()

    def test_success_path_uses_fixed_compose_target_and_reports_token(self):
        """Only approved target reaches compose restart; token never enters argv."""
        calls = []
        class Result:
            returncode = 0
            stdout = "running-container-id\n"
        def fake_call(cmd, **kwargs):
            calls.append((cmd, kwargs))
            if "inspect" in cmd:
                return type("R", (), {"returncode": 0, "stdout": "true\n"})()
            return Result()
        def fake_bridge(verb, *args, **kwargs):
            self.assertEqual(kwargs["environment"], "production")
            if verb == "claim":
                return {"operation": {"id": "8f14e45f-ceea-467a-9b5a-1f2d3c4b5a69", "target": "celery_beat"}, "token": "FAKE-ONE-TIME-TOKEN-VALUE"}
            if verb == "complete":
                self.assertEqual(kwargs["input"], "FAKE-ONE-TIME-TOKEN-VALUE\n")
                self.assertNotIn("FAKE-ONE-TIME-TOKEN-VALUE", repr(args))
                return {"status": "succeeded"}
            raise AssertionError(verb)
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text("# synthetic")
            lock_dir = root / "lock"
            with patch.object(runner, "bridge", side_effect=fake_bridge), \
                 patch.object(runner, "call", side_effect=fake_call), \
                 patch.object(runner.shutil, "which", return_value="/usr/bin/docker"), \
                 patch.object(runner, "ROOT", root), \
                 patch.object(runner, "Path", side_effect=lambda _: SimpleNamespace(exists=lambda: False)), \
                 patch.object(runner, "LOCK_DIR", lock_dir), \
                 patch.object(runner, "LOCK", lock_dir / "test.lock"), \
                 patch("sys.argv", ["host_runner.py", "--environment", "production"]):
                runner.main()
        restart_commands = [args for args, _ in calls if "restart" in args]
        self.assertEqual(len(restart_commands), 1)
        self.assertEqual(restart_commands[0][-2:], ["restart", "celery_beat"])
        self.assertEqual(restart_commands[0][:5], ["docker", "compose", "-f", "compose.production.yaml", "restart"])

    def test_environment_is_explicit_and_uses_only_fixed_files(self):
        self.assertEqual(runner.compose_command("monorepo"), ["docker", "compose", "--env-file", "../.env", "-f", "../compose.yaml"])
        self.assertEqual(runner.compose_command("staging"), ["docker", "compose", "-f", "compose.staging.yaml"])
        self.assertNotIn("compose.dev.yaml", runner.compose_command("production"))
        with patch("sys.argv", ["host_runner.py", "--dry-run"]), self.assertRaises(SystemExit):
            runner.main()

    def test_managed_runner_rejects_a_container_from_another_checkout(self):
        compose = ["docker", "compose", "--project-directory", "/managed", "-f", "/managed/compose.yaml"]
        responses = [SimpleNamespace(returncode=0, stdout="fixture-id\n"),
                     SimpleNamespace(returncode=0, stdout="/different|/different/compose.yaml\n")]
        with patch.object(runner, "call", side_effect=responses) as call:
            self.assertFalse(runner.managed_web_ready(compose))
        self.assertEqual(call.call_count, 2)
        self.assertNotIn("exec", call.call_args.args[0])


class HostRunnerClaimValidationTests(TestCase):
    """The bridge answer comes from the less trusted web container."""

    def run_with_claim(self, claim):
        calls, completions = [], []
        def fake_bridge(verb, *args, **kwargs):
            if verb == "claim":
                return claim
            completions.append(args)
            return {"status": "failed"}
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text("# synthetic")
            with patch.object(runner, "bridge", side_effect=fake_bridge), \
                 patch.object(runner, "call", side_effect=lambda cmd, **kw: calls.append(cmd)), \
                 patch.object(runner.shutil, "which", return_value="/usr/bin/docker"), \
                 patch.object(runner, "ROOT", root), \
                 patch.object(runner, "Path", side_effect=lambda _: SimpleNamespace(exists=lambda: False)), \
                 patch.object(runner, "LOCK_DIR", root / "lock"), \
                 patch.object(runner, "LOCK", root / "lock" / "test.lock"), \
                 patch("sys.argv", ["host_runner.py", "--environment", "production"]):
                with self.assertRaises(RuntimeError):
                    runner.main()
        return calls, completions

    def test_malformed_claims_never_reach_docker(self):
        valid_id = "8f14e45f-ceea-467a-9b5a-1f2d3c4b5a69"
        for claim in (
            {"operation": {"id": "x\nOperation forged: succeeded", "target": "celery_beat"}, "token": "A" * 32},
            {"operation": {"id": valid_id, "target": ["celery_beat"]}, "token": "A" * 32},
            {"operation": {"id": valid_id, "target": "celery_beat"}, "token": "short"},
            {"operation": {"id": valid_id, "target": "celery_beat"}, "token": "A" * 32 + "\n--outcome"},
            {"operation": "celery_beat", "token": "A" * 32},
        ):
            with self.subTest(claim=claim):
                calls, completions = self.run_with_claim(claim)
                self.assertEqual(calls, [])
                self.assertEqual(completions, [])

    def test_blocked_target_is_reported_failed_without_docker(self):
        claim = {"operation": {"id": "8f14e45f-ceea-467a-9b5a-1f2d3c4b5a69", "target": "redis"}, "token": "A" * 32}
        completions = []
        def fake_bridge(verb, *args, **kwargs):
            if verb == "claim":
                return claim
            completions.append(args)
            return {"status": "failed"}
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text("# synthetic")
            with patch.object(runner, "bridge", side_effect=fake_bridge), \
                 patch.object(runner, "call") as call, \
                 patch.object(runner.shutil, "which", return_value="/usr/bin/docker"), \
                 patch.object(runner, "ROOT", root), \
                 patch.object(runner, "Path", side_effect=lambda _: SimpleNamespace(exists=lambda: False)), \
                 patch.object(runner, "LOCK_DIR", root / "lock"), \
                 patch.object(runner, "LOCK", root / "lock" / "test.lock"), \
                 patch("sys.argv", ["host_runner.py", "--environment", "production"]), \
                 self.assertRaises(SystemExit):
                runner.main()
        call.assert_not_called()
        self.assertIn("failed", completions[0])
