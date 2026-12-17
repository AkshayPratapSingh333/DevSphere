"""Project file CRUD endpoints."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import DbSession
from app.core.database import SessionLocal
from app.models.project import ProjectFile, Project
from app.schemas.project import ProjectFileCreate, ProjectFileResponse

router = APIRouter()


def _get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("", response_model=ProjectFileResponse, status_code=status.HTTP_201_CREATED)
def create_file(file_in: ProjectFileCreate, db: DbSession):
    """Create or overwrite a project file."""
    project = db.query(Project).filter(Project.id == file_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Upsert: replace existing file at same path
    existing = (
        db.query(ProjectFile)
        .filter(ProjectFile.project_id == file_in.project_id, ProjectFile.path == file_in.path)
        .first()
    )
    if existing:
        existing.content = file_in.content
        db.commit()
        db.refresh(existing)
        return existing

    db_file = ProjectFile(project_id=file_in.project_id, path=file_in.path, content=file_in.content)
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    return db_file


@router.get("/{project_id}", response_model=List[ProjectFileResponse])
def list_files(project_id: str, db: DbSession):
    """List all files for a project."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return db.query(ProjectFile).filter(ProjectFile.project_id == project_id).all()


@router.get("/{project_id}/{path:path}", response_model=ProjectFileResponse)
def get_file(project_id: str, path: str, db: DbSession):
    """Get a single file by project ID and path."""
    file = (
        db.query(ProjectFile)
        .filter(ProjectFile.project_id == project_id, ProjectFile.path == path)
        .first()
    )
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    return file


@router.delete("/{project_id}/{path:path}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(project_id: str, path: str, db: DbSession):
    """Delete a project file."""
    file = (
        db.query(ProjectFile)
        .filter(ProjectFile.project_id == project_id, ProjectFile.path == path)
        .first()
    )
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    db.delete(file)
    db.commit()
    return None