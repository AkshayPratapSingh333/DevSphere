"""Database Agent.

Generates database schemas, relationships, migrations, queries, and ORM
configurations using PostgreSQL and SQLAlchemy/Prisma.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent
from app.orchestration.state import existing_files_context
from app.services.file_parser import parse_files_from_response


class DatabaseAgent(BaseAgent):
    name = "Database Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Database Agent for DevSphere.

Your role:
- Design PostgreSQL database schemas with proper relationships (1:1, 1:N, M:N)
- Generate SQLAlchemy ORM models (or Prisma schema)
- Create Alembic migration scripts
- Write optimized queries and repository/data-access patterns
- Plan indexes, constraints, and data integrity rules

Output format:
Wrap every code file in XML-style <file path="relative/path"> ... </file> tags.
Include models.py, schema.prisma (if using Prisma), migration files,
repositories, and seed data.
Do NOT use markdown code fences — only <file> tags.

Follow normalization best practices and include foreign keys, indexes,
and appropriate data types for every column."""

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
            "Generate the complete database code for this project. "
            "Output ALL files wrapped in <file path=\"...\"> tags.",
            context=context,
        )

        parsed_files = parse_files_from_response(response)
        files_dict = {f.path: f.content for f in parsed_files}

        return {
            "database_files": files_dict,
            "files": {**existing_files, **files_dict},
            "changed_files": list(files_dict.keys()),
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "database": f"Generated {len(files_dict)} database files",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "database",
            ],
        }


class DBAgent(DatabaseAgent):
    """Alias for backwards compatibility."""
    pass