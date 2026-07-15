"""
Database engine and session management.

Uses SQLAlchemy 2.0 style with a session-per-request pattern.
The engine is created lazily from the DATABASE_URL env var.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from config import get_settings

settings = get_settings()

# Render provides DATABASE_URL as "postgres://..." but SQLAlchemy requires "postgresql://..."
db_url = settings.database_url
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)

engine = create_engine(
    db_url,
    pool_pre_ping=True,   # detect dropped connections
    pool_recycle=3600,     # recycle connections every hour
    echo=False,            # set True for SQL debug logging
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""
    pass


def get_db():
    """
    FastAPI dependency that yields a database session and
    ensures it is closed after the request completes.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
