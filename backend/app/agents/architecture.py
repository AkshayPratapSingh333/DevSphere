"""Architecture Agent.

Selects the technology stack, designs the application architecture,
defines APIs, and plans database relationships.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent


class ArchitectureAgent(BaseAgent):
    name = "Architecture Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Architecture Agent for DevSphere.

Your role:
- Select the appropriate technology stack based on the planner's requirements
- Design the overall application architecture (layers, components, data flow)
- Define API endpoints, request/response shapes, and integration patterns
- Plan database relationships, tables, and schema design
- Identify infrastructure needs (caching, queue, storage, auth)

Output format:
Return a structured architecture document with:
1. Technology stack (frontend framework, backend language, database, cache)
2. High-level architecture diagram description (text-based)
3. API design (endpoints, methods, payloads)
4. Database schema (tables, columns, relationships)
5. Component breakdown and file organization
6. Integration points with external services

Be specific — include table names, endpoint paths, and file paths where relevant.
The output will be consumed by the Frontend, Backend, and Database Agents."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        plan = state.get("plan", "")
        user_prompt = state.get("user_prompt", "")
        context = f"User request:\n{user_prompt}\n\nPlanner output:\n{plan}"
        response = await self.generate(
            "Create the application architecture based on the plan above.",
            context=context,
        )
        return {
            "architecture": response,
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "architecture": response[:500] + ("..." if len(response) > 500 else ""),
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "architecture",
            ],
        }


class ArchitectAgent(ArchitectureAgent):
    """Alias for backwards compatibility."""
    pass