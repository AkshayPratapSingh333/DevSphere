"""Project version (snapshot) endpoints."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import DbSession
from app.core.database import SessionLocal
from app.models.project import Version, Project
from app.schemas.project import VersionCreate, VersionResponse

router = APIRouter()


def _get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("", response_model=VersionResponse, status_code=status.HTTP_201_CREATED)
def create_version(version_in: VersionCreate, db: DbSession):
    """Create a new version snapshot for a project."""
    project = db.query(Project).filter(Project.id == version_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    import json
    changed_files_json = json.dumps(version_in.changed_files)

    db_version = Version(
        project_id=version_in.project_id,
        version_number=version_in.version_number,
        prompt=version_in.prompt,
        model=version_in.model,
        changed_files=changed_files_json,
        type=version_in.type,
        file_count=version_in.file_count,
        restored_from=version_in.restored_from,
    )
    db.add(db_version)

    # Update project's current version
    project.current_version = max(project.current_version, version_in.version_number)
    db.commit()
    db.refresh(db_version)
    return db_version


@router.get("/{project_id}", response_model=List[VersionResponse])
def list_versions(project_id: str, db: DbSession):
    """List all versions for a project (newest first)."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return (
        db.query(Version)
        .filter(Version.project_id == project_id)
        .order_by(Version.version_number.desc())
        .all()
    )


@router.get("/{project_id}/{version_number}", response_model=VersionResponse)
def get_version(project_id: str, version_number: int, db: DbSession):
    """Get a specific version of a project."""
    version = (
        db.query(Version)
        .filter(Version.project_id == project_id, Version.version_number == version_number)
        .first()
    )
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")
    return version