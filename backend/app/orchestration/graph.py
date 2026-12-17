"""LangGraph workflow graph — wires the 10 specialized agents together.

Workflow:
    START
      │
      ▼
  planner  →  architecture
      │           │
      ▼           ▼
    frontend  backend  database   (parallel)
      │           │           │
      └───────────┴───────────┘
              │
              ▼
         testing  (parallel with security & code_review)
         security
         code_review
              │
              ▼
        version_control
              │
              ▼
         deployment
              │
              ▼
            END
"""

from typing import Any, Dict, List, Optional

from langgraph.graph import StateGraph, END

from app.agents.planner import ProjectPlannerAgent
from app.agents.architecture import ArchitectureAgent
from app.agents.frontend import FrontendAgent
from app.agents.backend import BackendAgent
from app.agents.database import DatabaseAgent
from app.agents.testing import TestingAgent
from app.agents.security import SecurityAgent
from app.agents.version_control import VersionControlAgent
from app.agents.deployment import DeploymentAgent
from app.agents.code_review import CodeReviewAgent
from app.orchestration.state import AgentState


class DevSphereOrchestrator:
    """Builds and runs the LangGraph multi-agent workflow."""

    def __init__(self):
        self.planner = ProjectPlannerAgent()
        self.architecture = ArchitectureAgent()
        self.frontend = FrontendAgent()
        self.backend = BackendAgent()
        self.database = DatabaseAgent()
        self.testing = TestingAgent()
        self.security = SecurityAgent()
        self.version_control = VersionControlAgent()
        self.deployment = DeploymentAgent()
        self.code_review = CodeReviewAgent()

        self.graph = self._build_graph()

    # ───────────────────────────────────────────────────────────────────
    # Node wrappers — each calls an agent.run() and merges the result
    # ───────────────────────────────────────────────────────────────────

    async def _safe_node(self, agent_name: str, agent, state: AgentState) -> AgentState:
        """Run an agent with error handling. Captures exceptions into state."""
        try:
            result = await agent.run(dict(state))
            for k in ("project_id", "user_id", "user_prompt", "model", "provider"):
                result.pop(k, None)
            return {
                **result,
                "current_step": agent_name,
            }
        except Exception as exc:
            error_msg = f"[{agent_name}] {str(exc)}"
            return {
                "current_step": agent_name,
                "errors": [
                    *state.get("errors", []),
                    error_msg,
                ],
                "agent_outputs": {
                    **state.get("agent_outputs", {}),
                    agent_name: f"ERROR: {error_msg}",
                },
            }

    async def _node_planner(self, state: AgentState) -> AgentState:
        return await self._safe_node("planner", self.planner, state)

    async def _node_architecture(self, state: AgentState) -> AgentState:
        return await self._safe_node("architecture", self.architecture, state)

    async def _node_frontend(self, state: AgentState) -> AgentState:
        return await self._safe_node("frontend", self.frontend, state)

    async def _node_backend(self, state: AgentState) -> AgentState:
        return await self._safe_node("backend", self.backend, state)

    async def _node_database(self, state: AgentState) -> AgentState:
        return await self._safe_node("database", self.database, state)

    async def _node_testing(self, state: AgentState) -> AgentState:
        return await self._safe_node("testing", self.testing, state)

    async def _node_security(self, state: AgentState) -> AgentState:
        return await self._safe_node("security", self.security, state)

    async def _node_code_review(self, state: AgentState) -> AgentState:
        return await self._safe_node("code_review", self.code_review, state)

    async def _node_version_control(self, state: AgentState) -> AgentState:
        return await self._safe_node("version_control", self.version_control, state)

    async def _node_deployment(self, state: AgentState) -> AgentState:
        return await self._safe_node("deployment", self.deployment, state)

    # ───────────────────────────────────────────────────────────────────
    # Graph construction
    # ───────────────────────────────────────────────────────────────────

    def _build_graph(self):
        builder = StateGraph(AgentState)

        # Add nodes
        builder.add_node("planner", self._node_planner)
        builder.add_node("architecture", self._node_architecture)
        builder.add_node("frontend", self._node_frontend)
        builder.add_node("backend", self._node_backend)
        builder.add_node("database", self._node_database)
        builder.add_node("testing", self._node_testing)
        builder.add_node("security", self._node_security)
        builder.add_node("code_review", self._node_code_review)
        builder.add_node("version_control", self._node_version_control)
        builder.add_node("deployment", self._node_deployment)

        # Entry point
        builder.set_entry_point("planner")

        # Sequential: planner → architecture
        builder.add_edge("planner", "architecture")

        # Parallel fan-out: architecture → [frontend, backend, database]
        builder.add_edge("architecture", "frontend")
        builder.add_edge("architecture", "backend")
        builder.add_edge("architecture", "database")

        # Parallel join: [frontend, backend, database] → [testing, security, code_review]
        builder.add_edge("frontend", "testing")
        builder.add_edge("backend", "testing")
        builder.add_edge("database", "testing")
        builder.add_edge("frontend", "security")
        builder.add_edge("backend", "security")
        builder.add_edge("database", "security")
        builder.add_edge("frontend", "code_review")
        builder.add_edge("backend", "code_review")
        builder.add_edge("database", "code_review")

        # QA → version_control → deployment → END
        builder.add_edge("testing", "version_control")
        builder.add_edge("security", "version_control")
        builder.add_edge("code_review", "version_control")
        builder.add_edge("version_control", "deployment")
        builder.add_edge("deployment", END)

        return builder.compile()

    # ───────────────────────────────────────────────────────────────────
    # Public run API
    # ───────────────────────────────────────────────────────────────────

    async def run(
        self,
        project_id: str,
        user_id: str,
        user_prompt: str,
        model: str = "llama3.2",
        provider: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        existing_files: Optional[Dict[str, str]] = None,
        files_to_delete: Optional[List[str]] = None,
    ) -> AgentState:
        """Execute the full multi-agent workflow for a user prompt.

        Existing project files (path -> content) are seeded into the state so
        agents can read and modify the current codebase instead of starting
        from {}. `files_to_delete` marks paths the agent wants removed.

        Returns the final AgentState after all agents have completed.
        """
        import datetime

        initial_state: AgentState = {
            "project_id": project_id,
            "user_id": user_id,
            "user_prompt": user_prompt,
            "model": model,
            "provider": provider,
            "files": dict(existing_files or {}),
            "changed_files": [],
            "files_to_delete": list(files_to_delete or []),
            "frontend_files": {},
            "backend_files": {},
            "database_files": {},
            "version_number": 0,
            "version_type": "ai",
            "git_commit_hash": None,
            "agent_checkpoint_id": None,
            "test_results": None,
            "security_report": None,
            "code_review_report": None,
            "review_score": None,
            "deployment_ready": False,
            "dockerfile": None,
            "ci_cd_config": None,
            "deployment_status": None,
            "deployment_url": None,
            "current_step": "initial",
            "completed_steps": [],
            "errors": [],
            "agent_outputs": {},
            "messages": [
                {"role": "user", "content": user_prompt}
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
            "created_at": datetime.datetime.utcnow().isoformat(),
            "updated_at": datetime.datetime.utcnow().isoformat(),
        }

        final_state = await self.graph.ainvoke(initial_state)
        return final_state  # type: ignore[return-value]