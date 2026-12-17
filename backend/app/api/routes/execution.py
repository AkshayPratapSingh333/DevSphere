"""Code execution endpoints — Docker sandbox for running generated apps."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.services.docker_sandbox import sandbox

router = APIRouter()


class ExecutionRequest(BaseModel):
    project_id: str
    files: Dict[str, str]
    timeout: int = 120


class ExecutionResponse(BaseModel):
    project_id: str
    stack: str
    exit_code: int
    logs: str
    container_id: Optional[str]
    status: str


@router.post("/run", response_model=ExecutionResponse)
async def run_code(request: ExecutionRequest):
    """Build a Docker image from project files and run it in a sandbox.

    Auto-detects the stack (Python/FastAPI or Node/Next.js) and selects
    the appropriate run command.  The container is removed after execution.
    """
    try:
        result = await sandbox.execute_project(
            project_files=request.files,
            timeout=request.timeout,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Sandbox execution failed: {str(exc)}",
        )

    return ExecutionResponse(
        project_id=request.project_id,
        stack=result.get("stack", "unknown"),
        exit_code=result.get("exit_code", -1),
        logs=result.get("logs", ""),
        container_id=result.get("container_id"),
        status=result.get("status", ""),
    )


@router.get("/images")
async def list_images() -> Dict[str, Any]:
    """List available Docker images."""
    try:
        images = sandbox.list_images()
        return {"images": images}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list images: {str(exc)}",
        )


@router.post("/prune")
async def prune_docker() -> Dict[str, Any]:
    """Prune unused Docker resources to free disk space."""
    try:
        result = sandbox.prune()
        return result
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to prune Docker: {str(exc)}",
        )