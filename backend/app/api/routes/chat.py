"""Chat message endpoints for AI conversations."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import DbSession
from app.core.database import SessionLocal
from app.models.project import Project
from app.orchestration.graph import DevSphereOrchestrator

router = APIRouter()

# Singleton orchestrator instance (shared with generation route)
orchestrator = DevSphereOrchestrator()


def _get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/generate")
async def generate_code(
    project_id: str,
    prompt: str,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    db: DbSession = None,
):
    """Send a prompt through the multi-agent orchestration graph.

    Runs the full LangGraph workflow (planner → architecture →
    frontend/backend/database → testing/security/code_review →
    version_control → deployment) and returns the aggregated result.
    """
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        final_state = await orchestrator.run(
            project_id=project_id,
            user_id="chat-user",
            user_prompt=prompt,
            model=model or "qwen/qwen3.8-27b",
            provider=provider or "groq",
            temperature=0.7,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agent orchestration failed: {str(exc)}",
        )

    return {
        "response": final_state.get("messages", [{}])[-1].get("content", ""),
        "project_id": project_id,
        "version_number": final_state.get("version_number", 0),
        "changed_files": final_state.get("changed_files", []),
        "files": final_state.get("files", {}),
        "agent_outputs": final_state.get("agent_outputs", {}),
        "deployment_ready": final_state.get("deployment_ready", False),
        "review_score": final_state.get("review_score"),
    }