"""Frontend Agent.

Generates React components, responsive layouts, pages, styling, and user
interactions using Next.js, TypeScript, and Tailwind CSS.
"""

from typing import Any, Dict

from app.agents.base import BaseAgent
from app.orchestration.state import existing_files_context
from app.services.file_parser import parse_files_from_response, ProjectFile


class FrontendAgent(BaseAgent):
    name = "Frontend Agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Frontend Agent for DevSphere.

Your role:
- Generate React + TypeScript components using Next.js App Router
- Create responsive layouts with Tailwind CSS and shadcn/ui
- Build pages, UI components, and user interactions
- Ensure accessibility, mobile responsiveness, and clean code structure

Tech stack requirements:
- Next.js 15+, React 19+, TypeScript (strict mode)
- Tailwind CSS for all styling (no inline styles, no CSS modules)
- shadcn/ui components where appropriate
- Functional components with hooks
- Default exports for pages, named exports for components

Output format:
Wrap every code file in XML-style <file path="relative/path"> ... </file> tags.
Include ALL files needed: page.tsx, components, layout.tsx, globals.css, etc.
Do NOT use markdown code fences — only <file> tags.

Generate complete, runnable frontend code that matches the architecture design."""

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
            "Generate the complete frontend code for this project. "
            "Output ALL files wrapped in <file path=\"...\"> tags.",
            context=context,
        )

        parsed_files = parse_files_from_response(response)
        files_dict = {f.path: f.content for f in parsed_files}

        return {
            "frontend_files": files_dict,
            "files": {**existing_files, **files_dict},
            "changed_files": list(files_dict.keys()),
            "agent_outputs": {
                **state.get("agent_outputs", {}),
                "frontend": f"Generated {len(files_dict)} frontend files",
            },
            "completed_steps": [
                *state.get("completed_steps", []),
                "frontend",
            ],
        }


class UIUXAgent(FrontendAgent):
    """Alias for backwards compatibility."""
    pass