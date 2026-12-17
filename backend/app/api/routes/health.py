"""Health-check endpoints."""

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter()


@router.get("")
async def health() -> dict:
    """Return basic service health information."""
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@router.get("/db")
async def health_db() -> dict:
    """Placeholder database health check (expanded in later phases)."""
    return {"database": "postgres", "status": "not_checked"}


@router.get("/redis")
async def health_redis() -> dict:
    """Placeholder Redis health check (expanded in later phases)."""
    return {"cache": "redis", "status": "not_checked"}