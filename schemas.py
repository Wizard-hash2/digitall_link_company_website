"""
Pydantic schemas for request validation and response serialisation.
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, EmailStr, field_validator


# ──────────────────────────────────────────────────────────
#  Auth schemas
# ──────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=50, description="Admin username")
    password: str = Field(..., min_length=1, max_length=128, description="Admin password")


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    admin: "AdminInfo"


class AdminInfo(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    is_superuser: bool
    last_login: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class MessageResponse(BaseModel):
    message: str
    detail: Optional[str] = None


# ──────────────────────────────────────────────────────────
#  Asset schemas
# ──────────────────────────────────────────────────────────

class AssetBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=2000)
    category: str = Field(..., description="One of: logos, posters, signage, banners, cards, branding")
    tags: Optional[str] = Field(None, max_length=500, description="Comma-separated tags")
    colors: Optional[str] = Field(None, max_length=200, description="Comma-separated hex colors")
    is_published: bool = True

    @field_validator("category")
    @classmethod
    def validate_category(cls, v):
        allowed = {"logos", "posters", "signage", "banners", "cards", "branding"}
        v_lower = v.lower().strip()
        if v_lower not in allowed:
            raise ValueError(f"Category must be one of: {', '.join(sorted(allowed))}")
        return v_lower


class AssetUpdate(BaseModel):
    """All fields optional for partial updates."""
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=2000)
    category: Optional[str] = None
    tags: Optional[str] = Field(None, max_length=500)
    colors: Optional[str] = Field(None, max_length=200)
    is_published: Optional[bool] = None

    @field_validator("category")
    @classmethod
    def validate_category(cls, v):
        if v is None:
            return v
        allowed = {"logos", "posters", "signage", "banners", "cards", "branding"}
        v_lower = v.lower().strip()
        if v_lower not in allowed:
            raise ValueError(f"Category must be one of: {', '.join(sorted(allowed))}")
        return v_lower


class AssetResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    category: str
    tags: List[str] = []
    colors: List[str] = []
    filename: str
    original_filename: str
    file_extension: str
    file_size_bytes: int
    mime_type: Optional[str] = None
    is_published: bool
    uploaded_by: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class AssetListResponse(BaseModel):
    total: int
    page: int
    per_page: int
    total_pages: int
    assets: List[AssetResponse]


# ──────────────────────────────────────────────────────────
#  Dashboard schemas
# ──────────────────────────────────────────────────────────

class CategoryStat(BaseModel):
    category: str
    count: int


class DashboardStats(BaseModel):
    total_assets: int
    published_assets: int
    unpublished_assets: int
    total_admins: int
    categories: List[CategoryStat]
    recent_uploads: List[AssetResponse]


# ── forward-ref resolution ──
TokenResponse.model_rebuild()
