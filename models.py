"""
SQLAlchemy ORM models for DigitalLink Graphics.

Two tables:
  - admin_users   : admin accounts with hashed passwords
  - assets        : uploaded design assets with metadata & categorisation
"""

from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Boolean,
    ForeignKey, Index,
)
from sqlalchemy.orm import relationship

from database import Base

# ── Asset category choices (must match frontend portfolio filters) ──
ASSET_CATEGORIES = (
    "logos", "posters", "signage",
    "banners", "cards", "branding",
)


class AdminUser(Base):
    """Admin user account for the CMS."""
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_superuser = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    last_login = Column(DateTime, nullable=True)

    assets = relationship("Asset", back_populates="uploaded_by", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<AdminUser id={self.id} username={self.username}>"


class Asset(Base):
    """A single uploaded design asset (logo, poster, signage, etc.)."""
    __tablename__ = "assets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String(50), nullable=False, index=True)
    tags = Column(String(500), nullable=True)          # comma-separated tags
    colors = Column(String(200), nullable=True)          # comma-separated hex colors
    filename = Column(String(255), nullable=False)       # stored filename on disk
    original_filename = Column(String(255), nullable=False)
    file_extension = Column(String(10), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=True)
    is_published = Column(Boolean, default=True, nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("admin_users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    uploaded_by = relationship("AdminUser", back_populates="assets")

    __table_args__ = (
        Index("ix_assets_category_published", "category", "is_published"),
    )

    @property
    def tags_list(self) -> list[str]:
        """Return tags as a list."""
        if not self.tags:
            return []
        return [t.strip() for t in self.tags.split(",") if t.strip()]

    @property
    def colors_list(self) -> list[str]:
        """Return colors as a list."""
        if not self.colors:
            return []
        return [c.strip() for c in self.colors.split(",") if c.strip()]

    def to_dict(self) -> dict:
        """Serialise to a dict suitable for JSON responses."""
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "tags": self.tags_list,
            "colors": self.colors_list,
            "filename": self.filename,
            "original_filename": self.original_filename,
            "file_extension": self.file_extension,
            "file_size_bytes": self.file_size_bytes,
            "mime_type": self.mime_type,
            "is_published": self.is_published,
            "uploaded_by": self.uploaded_by.username if self.uploaded_by else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<Asset id={self.id} title={self.title!r} category={self.category}>"
