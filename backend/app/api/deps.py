"""FastAPI dependencies for database and Redis access."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.redis import get_redis


def get_db_session() -> Session:
    """Yield a SQLAlchemy session for the request lifecycle."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Typed dependency aliases for clean route signatures
DbSession = Annotated[Session, Depends(get_db_session)]
RedisClient = Annotated[object, Depends(get_redis)]