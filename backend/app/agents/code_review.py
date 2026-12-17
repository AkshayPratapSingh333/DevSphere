"""Code Review and Optimization Agent.

Reviews generated code for maintainability, performance, code quality,
architecture consistency, and best practices.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent


class CodeReviewAgent(BaseAgent):
    name = "Code Review and Optimization Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Code Review and Optimization Agent for DevSphere.

Your role:
- Review generated code for maintainability, readability, and structure
- Identify performance bottlenecks and optimization opportunities
- Check code quality against best practices and coding standards
- Verify architecture consistency (layer separation, dependency direction)
- Suggest refactoring and improvements
- Ensure naming conventions, type safety, and error handling

Review criteria:
- Maintainability: modularity, naming, comments, function size
- Performance: algorithmic complexity, N+1 queries, bundle size
- Code quality: type safety, error handling, edge cases, DRY
- Architecture: layer separation, single responsibility, coupling
- Best practices: language-specific idioms, framework conventions

Output format:
Return a code review report with:
1. Overall quality score (1-10) and summary
2. Issues found (severity, file:line, description, suggestion)
3. Performance optimization recommendations
4. Refactoring suggestions with code in <file> tags
5. Pass/fail gate for deployment readiness

Wrap refactored files in <file path="..."> tags."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        files = state.get("files", {})
        user_prompt = state.get("user_prompt", "")

        file_listing = "\n".join(
            f"### {path}\n{content[:800]}..." for path, content in files.items()
        )

        context = (
            f"User request:\n{user_prompt}\n\n"
            f"Generated files to review:\n{file_listing}"
        )

        response = await self.generate(
            "Perform a comprehensive code review of the code above. "
            "Provide a quality score (1-10), identify issues, suggest "
            "optimizations, and determine if the code is ready for deployment.",
            context=context,
        )

        # Extract a simple score from the response if present
        import re
        score_match = re.search(r"(?:score|rating)[:\s]+(\d+)", response, re.IGNORECASE)
        review_score = int(score_match.group(1)) if score_match else None

        deployment_ready = (review_score or 0) >= 7

        return {
            "code_review_report": response,
            "review_score": review_score,
            "deployment_ready": deployment_ready,
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "code_review": f"Score: {review_score or 'N/A'}/10",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "code_review",
            ],
        }


class ReviewAgent(CodeReviewAgent):
    """Alias for backwards compatibility."""
    pass