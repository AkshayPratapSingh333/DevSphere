"""Chat message endpoints for AI conversations."""

from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import DbSession
from app.core.database import SessionLocal
from app.models.project import ChatMessage, Project, ProjectFile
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


from pydantic import BaseModel


class ChatRequest(BaseModel):
    projectId: Optional[str] = None
    prompt: str
    modelId: Optional[str] = None
    conversationId: Optional[str] = None


@router.post("")
async def chat_root(body: ChatRequest, db: DbSession = None):
    """Handle POST /api/chat from the frontend chat interface."""
    provider = None
    model = body.modelId or "llama3.2"
    if ":" in model:
        provider, model = model.split(":", 1)
    try:
        # Load the project's current files from PostgreSQL so the agent can
        # read and modify existing code instead of starting from {}.
        existing_files: Dict[str, str] = {}
        project_row = None
        if body.projectId and db is not None:
            project_row = (
                db.query(Project).filter(Project.id == body.projectId).first()
            )
            if project_row:
                existing_files = {
                    pf.path: pf.content
                    for pf in db.query(ProjectFile)
                    .filter(ProjectFile.project_id == project_row.id)
                    .all()
                }

        result = await orchestrator.run(
            project_id=body.projectId or "default",
            user_id="dev-user",
            user_prompt=body.prompt,
            model=model,
            provider=provider,
            existing_files=existing_files,
        )
        files_dict = result.get("files") or {}
        generated_files = [
            {"path": path, "content": content}
            for path, content in files_dict.items()
        ] if isinstance(files_dict, dict) else result.get("generated_files", [])

        project_payload = None
        explanation = result.get("plan") or result.get("summary") or result.get("explanation") or "Done."
        conv_id = body.conversationId or "default"
        if body.projectId and db is not None and project_row is not None:
            proj = project_row
            # Upsert generated/modified files.
            for gf in generated_files:
                existing = (
                    db.query(ProjectFile)
                    .filter(
                        ProjectFile.project_id == proj.id,
                        ProjectFile.path == gf["path"],
                    )
                    .first()
                )
                if existing:
                    existing.content = gf["content"]
                else:
                    db.add(
                        ProjectFile(
                            project_id=proj.id,
                            path=gf["path"],
                            content=gf["content"],
                        )
                    )
            # Apply targeted file deletions requested by the agent.
            deleted_paths = result.get("files_to_delete") or []
            if deleted_paths:
                db.query(ProjectFile).filter(
                    ProjectFile.project_id == proj.id,
                    ProjectFile.path.in_(deleted_paths),
                ).delete(synchronize_session=False)
            if generated_files or deleted_paths:
                proj.current_version = (proj.current_version or 0) + 1
                db.add(
                    ChatMessage(
                        project_id=proj.id,
                        conversation_id=conv_id,
                        role="user",
                        content=body.prompt,
                    )
                )
                db.add(
                    ChatMessage(
                        project_id=proj.id,
                        conversation_id=conv_id,
                        role="assistant",
                        content=explanation,
                    )
                )
                db.commit()
                db.refresh(proj)
                project_payload = {
                    "id": proj.id,
                    "name": proj.name,
                    "model": proj.model,
                    "currentVersion": proj.current_version,
                    "updatedAt": proj.updated_at.isoformat() if proj.updated_at else None,
                }

        return {
            "project": project_payload,
            "explanation": explanation,
            "generatedFiles": generated_files,
            "conversationId": conv_id,
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agent orchestration error ({provider or 'default'}:{model}): {str(exc)}",
        )


@router.get("/{project_id}")
def get_chat_history(project_id: str, db: DbSession):
    """Return saved chat messages for a project ordered chronologically."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.project_id == project_id)
        .order_by(ChatMessage.id.asc())
        .all()
    )
    conversation_id = rows[-1].conversation_id if rows else None
    return {
        "projectId": project_id,
        "conversationId": conversation_id,
        "messages": [
            {
                "role": row.role,
                "content": row.content,
                "createdAt": row.created_at.isoformat() if row.created_at else None,
            }
            for row in rows
        ],
    }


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