"""Security Agent.

Performs static code analysis, dependency vulnerability checks, secret
detection, authentication checks, and OWASP-based security assessments.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent


class SecurityAgent(BaseAgent):
    name = "Security Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Security Agent for DevSphere.

Your role:
- Perform static code analysis (SAST) on generated code
- Check dependencies for known vulnerabilities (pip-audit, npm audit)
- Detect secrets, API keys, and credentials hardcoded in source
- Verify authentication and authorization implementation
- Conduct OWASP Top 10-based security assessments
- Flag SQL injection, XSS, CSRF, path traversal, and insecure dependencies

Security tools to reference:
- Bandit (Python SAST)
- Semgrep (multi-language SAST)
- OWASP ZAP (dynamic scanning)
- pip-audit / npm audit (dependency vuln scanning)

Output format:
Return a security assessment report with:
1. Risk level (LOW/MEDIUM/HIGH/CRITICAL)
2. Identified vulnerabilities with file:line references
3. Secret detection results
4. Dependency vulnerability summary
5. OWASP Top 10 compliance checklist
6. Recommended remediation steps with code fixes in <file> tags

Wrap any code fix files in <file path="..."> tags."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        files = state.get("files", {})
        user_prompt = state.get("user_prompt", "")

        file_listing = "\n".join(
            f"### {path}\n{content[:800]}..." for path, content in files.items()
        )

        context = (
            f"User request:\n{user_prompt}\n\n"
            f"Generated files to audit:\n{file_listing}"
        )

        response = await self.generate(
            "Perform a comprehensive security assessment of the code above. "
            "Check for OWASP Top 10 vulnerabilities, hardcoded secrets, "
            "insecure dependencies, and authentication issues.",
            context=context,
        )

        return {
            "security_report": response,
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "security": response[:300] + ("..." if len(response) > 300 else ""),
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "security",
            ],
        }


class AuditAgent(SecurityAgent):
    """Alias for backwards compatibility."""
    pass