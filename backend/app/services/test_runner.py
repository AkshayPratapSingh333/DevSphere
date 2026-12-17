"""Test runner service — executes Pytest, Vitest, and Playwright tests.

Runs automated tests inside Docker sandboxes for isolation.  Supports:
- Backend: Pytest (Python)
- Frontend: Vitest (unit/component), Playwright (E2E)

Parses test output into structured results (passed/failed/skipped counts,
failure details, coverage hints).

Used by: app/agents/testing.py, app/api/routes/testing.py
"""

import json
import re
import uuid
from typing import Any, Dict, List, Optional

from app.services.docker_sandbox import DockerSandbox


class TestRunner:
    """Executes test suites in isolated Docker containers."""

    def __init__(self, sandbox: Optional[DockerSandbox] = None):
        self.sandbox = sandbox or DockerSandbox()

    # ─────────────────────────────────────────────────────────────────
    # Public API
    # ─────────────────────────────────────────────────────────────────

    async def run_pytest(
        self,
        project_files: Dict[str, str],
        test_paths: Optional[List[str]] = None,
        timeout: int = 120,
    ) -> Dict[str, Any]:
        """Run Pytest tests for a Python project."""
        files = dict(project_files)
        if "requirements.txt" in files:
            req = files["requirements.txt"]
            if "pytest" not in req:
                files["requirements.txt"] = req.rstrip() + "\npytest>=8.0.0\npytest-asyncio>=0.23.0\n"
        else:
            files["requirements.txt"] = "pytest>=8.0.0\npytest-asyncio>=0.23.0\n"

        test_cmd = ["pytest", "-v", "--tb=short"]
        if test_paths:
            test_cmd.extend(test_paths)
        else:
            test_cmd.append("tests/")

        result = await self._run_in_sandbox(
            files,
            command=test_cmd,
            timeout=timeout,
            stack="backend",
        )

        return self._parse_pytest_output(result.get("logs", ""))

    async def run_vitest(
        self,
        project_files: Dict[str, str],
        timeout: int = 120,
    ) -> Dict[str, Any]:
        """Run Vitest tests for a frontend (Next.js/React) project."""
        files = dict(project_files)
        if "package.json" in files:
            try:
                pkg = json.loads(files["package.json"])
                deps = pkg.setdefault("devDependencies", {})
                deps.setdefault("vitest", "^3.0.0")
                deps.setdefault("jsdom", "^24.0.0")
                files["package.json"] = json.dumps(pkg, indent=2) + "\n"
            except json.JSONDecodeError:
                pass

        if "vitest.config.ts" not in files:
            files["vitest.config.ts"] = (
                "import { defineConfig } from 'vitest/config'\n"
                "export default defineConfig({\n"
                "  test: {\n"
                "    environment: 'jsdom',\n"
                "    globals: true,\n"
                "  },\n"
                "})\n"
            )

        result = await self._run_in_sandbox(
            files,
            command=["npx", "vitest", "run", "--reporter=verbose"],
            timeout=timeout,
            stack="frontend",
        )

        return self._parse_vitest_output(result.get("logs", ""))

    async def run_playwright(
        self,
        project_files: Dict[str, str],
        timeout: int = 180,
    ) -> Dict[str, Any]:
        """Run Playwright E2E tests for a frontend project."""
        files = dict(project_files)

        if "package.json" in files:
            try:
                pkg = json.loads(files["package.json"])
                deps = pkg.setdefault("devDependencies", {})
                deps.setdefault("@playwright/test", "^1.45.0")
                files["package.json"] = json.dumps(pkg, indent=2) + "\n"
            except json.JSONDecodeError:
                pass

        if "playwright.config.ts" not in files:
            files["playwright.config.ts"] = (
                "import { defineConfig, devices } from '@playwright/test'\n"
                "export default defineConfig({\n"
                "  testDir: './tests/e2e',\n"
                "  use: { baseURL: 'http://localhost:3000' },\n"
                "  projects: [\n"
                "    { name: 'chromium', use: devices['Desktop Chrome'] },\n"
                "  ],\n"
                "})\n"
            )

        result = await self._run_in_sandbox(
            files,
            command=["npx", "playwright", "test", "--reporter=line"],
            timeout=timeout,
            stack="frontend",
        )

        return self._parse_playwright_output(result.get("logs", ""))

    # ─────────────────────────────────────────────────────────────────
    # Internal: run arbitrary command in sandbox
    # ─────────────────────────────────────────────────────────────────

    async def _run_in_sandbox(
        self,
        project_files: Dict[str, str],
        command: List[str],
        timeout: int,
        stack: str,
    ) -> Dict[str, Any]:
        """Build and run a container with a custom command."""
        image_id = await self.sandbox.build_image(
            project_files=project_files,
            tag=f"devsphere-test:{uuid.uuid4().hex[:8]}",
        )

        ports = {}
        if stack == "backend":
            ports = {"8000/tcp": 8000}
        elif stack == "frontend":
            ports = {"3000/tcp": 3000}

        return await self.sandbox.run_container(
            image_id=image_id,
            command=command,
            ports=ports,
            timeout=timeout,
        )

    # ─────────────────────────────────────────────────────────────────
    # Output parsers
    # ─────────────────────────────────────────────────────────────────

    def _parse_pytest_output(self, logs: str) -> Dict[str, Any]:
        """Parse Pytest summary output into structured results."""
        result: Dict[str, Any] = {
            "framework": "pytest",
            "passed": 0,
            "failed": 0,
            "skipped": 0,
            "errors": 0,
            "total": 0,
            "success": False,
            "raw_output": logs,
            "failures": [],
        }

        summary_match = re.search(
            r"(\d+) passed(?:, (\d+) failed)?(?:, (\d+) skipped)?",
            logs,
        )
        if summary_match:
            result["passed"] = int(summary_match.group(1) or 0)
            result["failed"] = int(summary_match.group(2) or 0)
            result["skipped"] = int(summary_match.group(3) or 0)

        result["total"] = result["passed"] + result["failed"] + result["skipped"]
        result["errors"] = logs.count("ERROR")
        result["success"] = result["failed"] == 0 and result["errors"] == 0

        failure_blocks = re.split(r"_{5,}", logs)
        for block in failure_blocks:
            if "FAILED" in block or "Error" in block:
                result["failures"].append(block.strip()[:500])

        return result

    def _parse_vitest_output(self, logs: str) -> Dict[str, Any]:
        """Parse Vitest output into structured results."""
        result: Dict[str, Any] = {
            "framework": "vitest",
            "passed": 0,
            "failed": 0,
            "skipped": 0,
            "total": 0,
            "success": False,
            "raw_output": logs,
            "failures": [],
        }

        passed = re.search(r"(\d+) passed", logs)
        failed = re.search(r"(\d+) failed", logs)
        skipped = re.search(r"(\d+) skipped", logs)

        if passed:
            result["passed"] = int(passed.group(1))
        if failed:
            result["failed"] = int(failed.group(1))
        if skipped:
            result["skipped"] = int(skipped.group(1))

        result["total"] = result["passed"] + result["failed"] + result["skipped"]
        result["success"] = result["failed"] == 0

        return result

    def _parse_playwright_output(self, logs: str) -> Dict[str, Any]:
        """Parse Playwright output into structured results."""
        result: Dict[str, Any] = {
            "framework": "playwright",
            "passed": 0,
            "failed": 0,
            "skipped": 0,
            "total": 0,
            "success": False,
            "raw_output": logs,
            "failures": [],
        }

        passed = re.search(r"passed\s+(\d+)", logs)
        failed = re.search(r"failed\s+(\d+)", logs)
        skipped = re.search(r"skipped\s+(\d+)", logs)

        if passed:
            result["passed"] = int(passed.group(1))
        if failed:
            result["failed"] = int(failed.group(1))
        if skipped:
            result["skipped"] = int(skipped.group(1))

        result["total"] = result["passed"] + result["failed"] + result["skipped"]
        result["success"] = result["failed"] == 0

        return result


# Module-level singleton
test_runner = TestRunner()