"""LangGraph shared state for the DevSphere multi-agent workflow.

The state is a TypedDict that flows through the LangGraph state machine.
Each agent reads from and writes to this shared state.
"""

from typing import Any, Dict, List, Optional, TypedDict


class AgentState(TypedDict, total=False):
    """Shared state passed between agents in the LangGraph workflow."""

    # ── Input ──────────────────────────────────────────────────────────
    project_id: str
    user_id: str
    user_prompt: str
    model: str
    provider: Optional[str]

    # ── Planning & Architecture ────────────────────────────────────────
    plan: Optional[str]          # Project Planner output
    architecture: Optional[str]  # Architecture Agent output

    # ── Generated Code ─────────────────────────────────────────────────
    files: Dict[str, str]        # path -> content (all project files)
    changed_files: List[str]     # paths modified in this generation
    frontend_files: Dict[str, str]
    backend_files: Dict[str, str]
    database_files: Dict[str, str]

    # ── Version Control ────────────────────────────────────────────────
    version_number: int
    version_type: str            # "ai" | "manual" | "restore"
    git_commit_hash: Optional[str]
    agent_checkpoint_id: Optional[str]

    # ── Quality Assurance ──────────────────────────────────────────────
    test_results: Optional[str]
    security_report: Optional[str]
    code_review_report: Optional[str]
    review_score: Optional[int]
    deployment_ready: bool

    # ── Deployment ─────────────────────────────────────────────────────
    dockerfile: Optional[str]
    ci_cd_config: Optional[str]
    deployment_status: Optional[str]
    deployment_url: Optional[str]

    # ── Control Flow ───────────────────────────────────────────────────
    current_step: str            # current workflow step name
    completed_steps: List[str]
    errors: List[str]
    agent_outputs: Dict[str, str]  # agent name -> output summary
    messages: List[Dict[str, str]]  # conversation history

    # ── LLM Configuration ──────────────────────────────────────────────
    temperature: float
    max_tokens: Optional[int]

    # ── Metadata ───────────────────────────────────────────────────────
    created_at: str
    updated_at: str