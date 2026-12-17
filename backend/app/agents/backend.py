"""Backend Agent.

Creates APIs, authentication, business logic, server-side functionality,
and integrations using Python and FastAPI.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent
from app.orchestration.state import existing_files_context
from app.services.file_parser import parse_files_from_response


class BackendAgent(BaseAgent):
    name = "Backend Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Backend Agent for DevSphere.

Your role:
- Create FastAPI REST APIs with proper routing, request validation, and responses
- Implement authentication (JWT, session-based) and authorization
- Write business logic and server-side functionality
- Set up integrations with external services and databases
- Handle errors, middleware, and request/response lifecycle

Tech stack requirements:
- Python 3.11+, FastAPI, SQLAlchemy or Prisma ORM
- Pydantic v2 for request/response schemas
- Alembic for database migrations
- JWT-based authentication
- Structured logging and error handling

Output format:
Wrap every code file in XML-style <file path="relative/path"> ... </file> tags.
Include main.py, route handlers, schemas, models, dependencies, etc.
Do NOT use markdown code fences — only <file> tags.

Generate production-ready backend code following FastAPI best practices."""

    async def run(self, state: Dict[str, Any]) -> Dict[str, Any]:
        architecture = state.get("architecture", "")
        plan = state.get("plan", "")
        user_prompt = state.get("user_prompt", "")
        existing_files = state.get("files", {})

        context = (
            f"User request:\n{user_prompt}\n\n"
            f"Architecture:\n{architecture}\n\n"
            f"Plan:\n{plan}\n\n"
            f"Existing files:\n{existing_files_context(existing_files)}"
        )

        response = await self.generate(
            "Generate the complete backend code for this project. "
            "Output ALL files wrapped in <file path=\"...\"> tags.",
            context=context,
        )

        parsed_files = parse_files_from_response(response)
        files_dict = {f.path: f.content for f in parsed_files}

        return {
            "backend_files": files_dict,
            "files": {**existing_files, **files_dict},
            "changed_files": list(files_dict.keys()),
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "backend": f"Generated {len(files_dict)} backend files",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "backend",
            ],
        }


class ServerAgent(BackendAgent):
    """Alias for backwards compatibility."""
    pass