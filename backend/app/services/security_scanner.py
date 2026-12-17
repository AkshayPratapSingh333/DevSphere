"""Security scanner service — runs Bandit, Semgrep, pip-audit, and npm audit.

Performs static application security testing (SAST) and dependency
vulnerability scanning on generated project files.  Produces OWASP-aligned
security assessment reports.

Used by: app/agents/security.py, app/api/routes/security.py
"""

import json
import os
import re
import subprocess
import tempfile
from typing import Any, Dict, List, Optional

from app.core.config import settings


class SecurityScanner:
    """Runs security scanning tools against project source code."""

    def __init__(self):
        self.tools_available = self._check_tools()

    def _check_tools(self) -> Dict[str, bool]:
        """Check which security tools are installed on the system."""
        tools = ["bandit", "semgrep", "pip-audit", "npm"]
        result: Dict[str, bool] = {}
        for tool in tools:
            try:
                subprocess.run(
                    [tool, "--version"],
                    capture_output=True,
                    text=True,
                    timeout=10,
                )
                result[tool] = True
            except (FileNotFoundError, subprocess.TimeoutExpired):
                result[tool] = False
        return result

    async def scan_project(
        self,
        project_files: Dict[str, str],
    ) -> Dict[str, Any]:
        """Run all available security scanners on a project."""
        report: Dict[str, Any] = {
            "risk_level": "LOW",
            "vulnerabilities": [],
            "secret_detection": {"secrets_found": 0, "details": []},
            "dependency_vulnerabilities": [],
            "owasp_compliance": {},
            "tools_run": [],
            "raw_results": {},
        }

        with tempfile.TemporaryDirectory() as tmpdir:
            for path, content in project_files.items():
                full_path = os.path.join(tmpdir, path)
                os.makedirs(os.path.dirname(full_path), exist_ok=True)
                with open(full_path, "w", encoding="utf-8") as f:
                    f.write(content)

            if self.tools_available.get("bandit"):
                bandit_result = self._run_bandit(tmpdir)
                report["tools_run"].append("bandit")
                report["raw_results"]["bandit"] = bandit_result
                report["vulnerabilities"].extend(bandit_result.get("issues", []))

            if self.tools_available.get("semgrep"):
                semgrep_result = self._run_semgrep(tmpdir)
                report["tools_run"].append("semgrep")
                report["raw_results"]["semgrep"] = semgrep_result
                report["vulnerabilities"].extend(semgrep_result.get("issues", []))

            if self.tools_available.get("pip-audit"):
                pip_result = self._run_pip_audit(tmpdir)
                report["tools_run"].append("pip-audit")
                report["raw_results"]["pip-audit"] = pip_result
                report["dependency_vulnerabilities"].extend(
                    pip_result.get("vulnerabilities", [])
                )

            if self.tools_available.get("npm"):
                npm_result = self._run_npm_audit(tmpdir)
                report["tools_run"].append("npm-audit")
                report["raw_results"]["npm-audit"] = npm_result
                report["dependency_vulnerabilities"].extend(
                    npm_result.get("vulnerabilities", [])
                )

        secret_result = self._detect_secrets(project_files)
        report["secret_detection"] = secret_result
        report["risk_level"] = self._compute_risk_level(report)
        report["owasp_compliance"] = self._assess_owasp(report)

        return report
        return report

    def _run_bandit(self, directory: str) -> Dict[str, Any]:
        """Run Bandit Python SAST scanner."""
        try:
            proc = subprocess.run(
                ["bandit", "-r", directory, "-f", "json"],
                capture_output=True,
                text=True,
                timeout=120,
            )
            data = json.loads(proc.stdout) if proc.stdout else {}

            issues: List[Dict[str, Any]] = []
            for res in data.get("results", []):
                issues.append({
                    "tool": "bandit",
                    "test_id": res.get("test_id", ""),
                    "test_name": res.get("test_name", ""),
                    "filename": res.get("filename", ""),
                    "line_number": res.get("line_number", 0),
                    "issue_severity": res.get("issue_severity", "UNKNOWN"),
                    "issue_confidence": res.get("issue_confidence", "UNKNOWN"),
                    "description": res.get("issue_text", ""),
                    "code": res.get("code", ""),
                })

            return {
                "issues": issues,
                "total_issues": len(issues),
                "success": proc.returncode in (0, 1),
            }
        except Exception as exc:
            return {"issues": [], "error": str(exc), "success": False}

    def _run_semgrep(self, directory: str) -> Dict[str, Any]:
        """Run Semgrep multi-language SAST scanner."""
        try:
            proc = subprocess.run(
                ["semgrep", "scan", "--config", "auto", "--json", directory],
                capture_output=True,
                text=True,
                timeout=120,
            )
            data = json.loads(proc.stdout) if proc.stdout else {}

            issues: List[Dict[str, Any]] = []
            for res in data.get("results", []):
                issues.append({
                    "tool": "semgrep",
                    "rule_id": res.get("rule_id", ""),
                    "filename": res.get("path", ""),
                    "line_number": res.get("start", {}).get("line", 0),
                    "severity": res.get("extra", {}).get("severity", "UNKNOWN"),
                    "description": res.get("extra", {}).get("message", ""),
                    "code": res.get("extra", {}).get("lines", ""),
                })

            return {
                "issues": issues,
                "total_issues": len(issues),
                "success": proc.returncode == 0,
            }
        except Exception as exc:
            return {"issues": [], "error": str(exc), "success": False}

    def _run_pip_audit(self, directory: str) -> Dict[str, Any]:
        """Run pip-audit for Python dependency vulnerabilities."""
        req_file = os.path.join(directory, "requirements.txt")
        if not os.path.exists(req_file):
            return {"vulnerabilities": [], "success": True, "skipped": True}

        try:
            proc = subprocess.run(
                ["pip-audit", "-r", req_file, "-f", "json"],
                capture_output=True,
                text=True,
                timeout=120,
            )
            data = json.loads(proc.stdout) if proc.stdout else {}

            vulns: List[Dict[str, Any]] = []
            for vuln in data.get("vulnerabilities", []):
                vulns.append({
                    "tool": "pip-audit",
                    "package": vuln.get("package", ""),
                    "version": vuln.get("version", ""),
                    "vuln_id": vuln.get("id", ""),
                    "description": vuln.get("description", ""),
                    "fix_versions": vuln.get("fix_versions", []),
                })

            return {
                "vulnerabilities": vulns,
                "total": len(vulns),
                "success": proc.returncode == 0,
            }
        except Exception as exc:
            return {"vulnerabilities": [], "error": str(exc), "success": False}

    def _run_npm_audit(self, directory: str) -> Dict[str, Any]:
        """Run npm audit for Node.js dependency vulnerabilities."""
        pkg_file = os.path.join(directory, "package.json")
        if not os.path.exists(pkg_file):
            return {"vulnerabilities": [], "success": True, "skipped": True}

        try:
            proc = subprocess.run(
                ["npm", "audit", "--json"],
                cwd=directory,
                capture_output=True,
                text=True,
                timeout=120,
            )
            data = json.loads(proc.stdout) if proc.stdout else {}

            vulns: List[Dict[str, Any]] = []
            advisory = data.get("advisories", {})
            for adv_id, adv in advisory.items():
                vulns.append({
                    "tool": "npm-audit",
                    "advisory_id": adv_id,
                    "package": adv.get("module_name", ""),
                    "severity": adv.get("severity", "unknown"),
                    "title": adv.get("title", ""),
                    "vulnerable_versions": adv.get("vulnerable_versions", ""),
                    "patched_version": adv.get("patched_versions", ""),
                })

            return {
                "vulnerabilities": vulns,
                "total": len(vulns),
                "success": True,
            }
        except Exception as exc:
            return {"vulnerabilities": [], "error": str(exc), "success": False}

    def _detect_secrets(self, project_files: Dict[str, str]) -> Dict[str, Any]:
        """Scan file contents for hardcoded secrets using regex patterns."""
        secret_patterns = [
            (r"(?i)(api[_-]?key|apikey)\s*[:=]\s*['\"]?([A-Za-z0-9_-]{20,})", "API Key"),
            (r"(?i)(secret[_-]?key|secretkey)\s*[:=]\s*['\"]?([A-Za-z0-9_-]{20,})", "Secret Key"),
            (r"(?i)(password|passwd|pwd)\s*[:=]\s*['\"]?([^\s'\"]{8,})", "Password"),
            (r"(?i)(token|access[_-]?token)\s*[:=]\s*['\"]?([A-Za-z0-9_-]{20,})", "Access Token"),
            (r"(?i)(sk-[A-Za-z0-9]{20,})", "OpenAI-style API key"),
            (r"(?i)(AIza[0-9A-Za-z\\-_]{35,})", "Google API key"),
            (r"(?i)(ghp_[A-Za-z0-9]{36,})", "GitHub personal access token"),
        ]

        secrets_found: List[Dict[str, str]] = []

        for path, content in project_files.items():
            for pattern, secret_type in secret_patterns:
                for match in re.finditer(pattern, content):
                    secrets_found.append({
                        "file": path,
                        "type": secret_type,
                        "line": content[: match.start()].count("\n") + 1,
                    })

        return {
            "secrets_found": len(secrets_found),
            "details": secrets_found[:20],
        }

    def _compute_risk_level(self, report: Dict[str, Any]) -> str:
        """Compute overall risk level from scan results."""
        vuln_count = len(report["vulnerabilities"])
        dep_count = len(report["dependency_vulnerabilities"])
        secret_count = report["secret_detection"]["secrets_found"]

        high_count = sum(
            1 for v in report["vulnerabilities"]
            if v.get("issue_severity", "").upper() in ("HIGH", "CRITICAL")
            or v.get("severity", "").upper() in ("HIGH", "CRITICAL")
        )

        if secret_count > 0 or high_count > 0:
            return "CRITICAL"
        if vuln_count > 10 or dep_count > 5:
            return "HIGH"
        if vuln_count > 0 or dep_count > 0:
            return "MEDIUM"
        return "LOW"

    def _assess_owasp(self, report: Dict[str, Any]) -> Dict[str, str]:
        """Assess OWASP Top 10 compliance based on findings."""
        checks = {
            "A01_Broken_Access_Control": "PASS",
            "A02_Cryptographic_Failures": "PASS",
            "A03_Injection": "PASS",
            "A04_Insecure_Design": "PASS",
            "A05_Security_Misconfiguration": "PASS",
            "A06_Vulnerable_Components": "PASS",
            "A07_Authentication_Failures": "PASS",
            "A08_Software_Data_Integrity": "PASS",
            "A09_Security_Logging": "PASS",
            "A10_Server-Side_Request_Forgery": "PASS",
        }

        for v in report["vulnerabilities"]:
            desc = (v.get("description", "") + " " + v.get("test_name", "")).lower()
            if "sql" in desc or "injection" in desc:
                checks["A03_Injection"] = "FAIL"
            if "xss" in desc or "cross-site" in desc:
                checks["A03_Injection"] = "FAIL"
            if "auth" in desc:
                checks["A07_Authentication_Failures"] = "FAIL"

        if report["secret_detection"]["secrets_found"] > 0:
            checks["A02_Cryptographic_Failures"] = "FAIL"
            checks["A05_Security_Misconfiguration"] = "FAIL"

        if report["dependency_vulnerabilities"]:
            checks["A06_Vulnerable_Components"] = "FAIL"

        return checks


# Module-level singleton
security_scanner = SecurityScanner()