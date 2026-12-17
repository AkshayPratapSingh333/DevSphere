"""Pydantic schemas for projects, files, and versions.

Used for request validation and response serialization in the API layer.
"""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict


# ──────────────────────────── Project ──────────────────────────────

class ProjectBase(BaseModel):
    name: str
    model: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    model: Optional[str] = None


class ProjectResponse(ProjectBase):
    id: UUID
    user_id: str
    current_version: int
    is_public: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ──────────────────────────── Project File ─────────────────────────

class ProjectFileBase(BaseModel):
    path: str
    content: str


class ProjectFileCreate(ProjectFileBase):
    project_id: str


class ProjectFileResponse(ProjectFileBase):
    id: int
    project_id: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ──────────────────────────── Version ──────────────────────────────

class VersionBase(BaseModel):
    version_number: int
    prompt: Optional[str] = None
    model: str
    changed_files: List[str] = []
    type: str = "ai"
    file_count: int = 0
    restored_from: Optional[int] = None


class VersionCreate(VersionBase):
    pass


class VersionResponse(VersionBase):
    id: int
    project_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ──────────────────────────── Composite ────────────────────────────

class ProjectWithFiles(ProjectResponse):
    files: List[ProjectFileResponse] = []
    versions: List[VersionResponse] = []