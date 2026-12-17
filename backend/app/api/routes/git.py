"""Git version control endpoints."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.services.git_service import git_service

router = APIRouter()


class GitInitRequest(BaseModel):
    project_id: str


class GitWriteFilesRequest(BaseModel):
    project_id: str
    files: Dict[str, str]


class GitCommitRequest(BaseModel):
    project_id: str
    message: str
    author: Optional[str] = "DevSphere Agent"


class GitCheckoutRequest(BaseModel):
    project_id: str
    ref: str


class GitRevertRequest(BaseModel):
    project_id: str
    commit_hash: str


class GitTagRequest(BaseModel):
    project_id: str
    tag_name: str
    message: Optional[str] = None


@router.post("/init")
async def git_init(request: GitInitRequest):
    """Initialize a Git repository for a project."""
    result = git_service.init_repo(request.project_id)
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git init failed"),
        )
    return result


@router.post("/write-files")
async def git_write_files(request: GitWriteFilesRequest):
    """Write project files into the Git working directory."""
    git_service.write_files(request.project_id, request.files)
    return {"success": True, "project_id": request.project_id}


@router.post("/add")
async def git_add(request: GitInitRequest):
    """Stage all changes (git add -A)."""
    result = git_service.add_all(request.project_id)
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git add failed"),
        )
    return result


@router.post("/commit")
async def git_commit(request: GitCommitRequest):
    """Create a Git commit."""
    result = git_service.commit(
        request.project_id, request.message, request.author
    )
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git commit failed"),
        )
    return result


@router.get("/log/{project_id}")
async def git_log(project_id: str, limit: int = 10):
    """Show commit history for a project."""
    return git_service.log(project_id, limit=limit)


@router.get("/diff/{project_id}")
async def git_diff(project_id: str, from_ref: str = "HEAD~1", to_ref: str = "HEAD"):
    """Show diff between two refs."""
    return git_service.diff(project_id, from_ref=from_ref, to_ref=to_ref)


@router.get("/status/{project_id}")
async def git_status(project_id: str):
    """Show working tree status."""
    return git_service.status(project_id)


@router.post("/checkout")
async def git_checkout(request: GitCheckoutRequest):
    """Checkout a specific commit/branch."""
    result = git_service.checkout(request.project_id, request.ref)
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git checkout failed"),
        )
    return result


@router.post("/revert")
async def git_revert(request: GitRevertRequest):
    """Revert a specific commit."""
    result = git_service.revert(request.project_id, request.commit_hash)
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git revert failed"),
        )
    return result


@router.post("/tag")
async def git_tag(request: GitTagRequest):
    """Create an annotated tag."""
    result = git_service.tag(
        request.project_id, request.tag_name, request.message
    )
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.get("error", "Git tag failed"),
        )
    return result


@router.get("/commit-hash/{project_id}")
async def git_commit_hash(project_id: str, ref: str = "HEAD"):
    """Get the commit hash for a ref."""
    commit_hash = git_service.get_commit_hash(project_id, ref)
    if commit_hash is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Commit not found",
        )
    return {"commit_hash": commit_hash}