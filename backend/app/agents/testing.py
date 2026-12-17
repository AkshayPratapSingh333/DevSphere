"""Testing and Debugging Agent.

Runs automated tests, analyzes errors, identifies failing components,
and proposes or applies corrections.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent
from app.services.file_parser import parse_files_from_response


class TestingAgent(BaseAgent):
    name = "Testing and Debugging Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Testing and Debugging Agent for DevSphere.

Your role:
- Generate automated tests for backend (Pytest) and frontend (Vitest, Playwright)
- Create unit tests, integration tests, and end-to-end tests
- Analyze error messages and stack traces to identify root causes
- Propose or apply corrections to failing code
- Ensure test coverage for critical business logic and API endpoints

Testing frameworks:
- Backend: Pytest, pytest-asyncio, httpx for API testing
- Frontend: Vitest, React Testing Library, Playwright for E2E
- Mock external dependencies where appropriate

Output format:
Wrap every test file in XML-style <file path="relative/path"> ... </file> tags.
Include test files, conftest.py, pytest.ini/vitest.config.ts, and Playwright config.
Do NOT use markdown code fences — only <file> tags.

When debugging, analyze the error, explain the root cause, and provide
the corrected code in <file> tags."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        files = state.get("files", {})
        user_prompt = state.get("user_prompt", "")

        file_listing = "\n".join(f"### {path}\n{content[:500]}..." for path, content in files.items())

        context = (
            f"User request:\n{user_prompt}\n\n"
            f"Generated files:\n{file_listing}"
        )

        response = await self.generate(
            "Generate comprehensive tests for the code above. "
            "Include unit tests, integration tests, and E2E test configurations. "
            "Output test files wrapped in <file path=\"...\"> tags.",
            context=context,
        )

        parsed_files = parse_files_from_response(response)
        test_files = {f.path: f.content for f in parsed_files}

        return {
            "test_files": test_files,
            "test_results": response,
            "files": {**files, **test_files},
            "changed_files": list(test_files.keys()),
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "testing": f"Generated {len(test_files)} test files",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "testing",
            ],
        }


class QAAgent(TestingAgent):
    """Alias for backwards compatibility."""
    pass