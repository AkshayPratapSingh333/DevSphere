"""LangGraph shared state for the DevSphere multi-agent workflow.

The state is a TypedDict that flows through the LangGraph state machine.
Each agent reads from and writes to this shared state.
"""

from typing import Annotated, Any, Dict, List, Optional, TypedDict


def _last_value(left: Any, right: Any) -> Any:
    return right if right is not None else left


def _merge_dicts(left: Optional[Dict[str, Any]], right: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    merged = dict(left or {})
    if right:
        merged.update(right)
    return merged


def _merge_lists(left: Optional[List[Any]], right: Optional[List[Any]]) -> List[Any]:
    return [*(left or []), *(right or [])]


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
    files: Annotated[Dict[str, str], _merge_dicts]        # path -> content (all project files)
    changed_files: Annotated[List[str], _merge_lists]     # paths modified in this generation
    frontend_files: Annotated[Dict[str, str], _merge_dicts]
    backend_files: Annotated[Dict[str, str], _merge_dicts]
    database_files: Annotated[Dict[str, str], _merge_dicts]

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
    current_step: Annotated[str, _last_value]            # current workflow step name
    completed_steps: Annotated[List[str], _merge_lists]
    errors: Annotated[List[str], _merge_lists]
    agent_outputs: Annotated[Dict[str, str], _merge_dicts]  # agent name -> output summary
    messages: Annotated[List[Dict[str, str]], _merge_lists]  # conversation history

    # ── LLM Configuration ──────────────────────────────────────────────
    temperature: float
    max_tokens: Optional[int]

    # ── Metadata ───────────────────────────────────────────────────────
    created_at: str
    updated_at: str