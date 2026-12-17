"""Database connection setup using SQLAlchemy.

Creates a synchronous engine (used by Alembic migrations and request
handlers) and a session factory.  All ORM models inherit from `Base`.
"""

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from app.core.config import settings

# Synchronous engine — `pool_pre_ping` recovers stale connections
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)

# Session factory used by the `get_db` dependency
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class every SQLAlchemy model inherits from
Base = declarative_base()


def get_db():
    """FastAPI dependency: yields a DB session and closes it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()