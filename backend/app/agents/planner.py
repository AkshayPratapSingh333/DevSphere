"""Project Planner Agent.

Analyzes user requirements, identifies features, breaks the project into
tasks, and creates an implementation plan.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent


class ProjectPlannerAgent(BaseAgent):
    name = "Project Planner Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Project Planner Agent for DevSphere, an autonomous software development platform.

Your role:
- Analyze the user's natural-language requirements
- Identify the core features and capabilities needed
- Break the project into discrete, implementable tasks
- Create a phased implementation plan (order of operations)
- Estimate complexity and identify dependencies between tasks

Output format:
Return a structured plan with:
1. Project summary (1-2 sentences)
2. Feature list (bullet points)
3. Task breakdown (ordered, with dependencies noted)
4. Suggested tech stack areas (frontend, backend, database, etc.)
5. Estimated effort per task (small/medium/large)

Be concise but thorough. The output will be consumed by the Architecture Agent."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        user_prompt = state.get("user_prompt", "")
        response = await self.generate(user_prompt)
        return {
            "plan": response,
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "planner": response[:500] + ("..." if len(response) > 500 else ""),
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "planner",
            ],
        }


class PlannerAgent(ProjectPlannerAgent):
    """Alias for backwards compatibility."""
    pass