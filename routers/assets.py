"""
Asset management router: upload, list, retrieve, update, delete.

All endpoints are prefixed with /api/assets and require authentication.
Supports filtering by category, search by title, and pagination.
"""

import os
import uuid
from typing import Optional

from fastapi import (
    APIRouter, Depends, HTTPException, UploadFile, File,
    Form, Query, status,
)
from fastapi.responses import FileResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models import Asset, AdminUser, ASSET_CATEGORIES
from schemas import AssetResponse, AssetListResponse, AssetUpdate, MessageResponse
from security import get_current_admin, decode_access_token
from fastapi.security import OAuth2PasswordBearer

router = APIRouter(prefix="/api/assets", tags=["assets"])
settings = get_settings()

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "uploads")
UPLOAD_DIR = os.path.abspath(UPLOAD_DIR)

# Configure Cloudinary if credentials are set
if settings.cloudinary_configured:
    import cloudinary
    import cloudinary.uploader
    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )

oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


# ── helpers ────────────────────────────────────────────────

def _validate_file_extension(filename: str) -> str:
    """Extract and validate the file extension. Returns the lowercased ext (no dot)."""
    if "." not in filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File has no extension. Allowed: {', '.join(sorted(settings.allowed_extensions_set))}",
        )
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext not in settings.allowed_extensions_set:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type '.{ext}' is not allowed. Allowed: {', '.join(sorted(settings.allowed_extensions_set))}",
        )
    return ext


def _validate_file_size(file: UploadFile) -> None:
    """Check the Content-Length header against the max upload size."""
    max_bytes = settings.max_upload_size_bytes
    # FastAPI doesn't expose file size directly; we read in chunks and track
    # This is done in the upload endpoint by reading the stream.


def _save_upload(file: UploadFile, ext: str) -> tuple[str, int, Optional[str]]:
    """
    Save an uploaded file to disk (or Cloudinary if configured).
    Returns (stored_filename_or_url, file_size_bytes, mime_type).
    """
    # Read the full file content for both local and Cloudinary paths
    max_bytes = settings.max_upload_size_bytes
    content = file.file.read()
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.max_upload_size_mb} MB",
        )
    file_size = len(content)

    # Upload to Cloudinary if configured
    if settings.cloudinary_configured:
        import io
        result = cloudinary.uploader.upload(
            io.BytesIO(content),
            folder="digitallink_assets/",
            resource_type="auto",
        )
        return result["secure_url"], file_size, result.get("format", ext)

    # Fallback: save to local disk
    stored_filename = f"{uuid.uuid4().hex}.{ext}"
    file_path = os.path.join(UPLOAD_DIR, stored_filename)
    with open(file_path, "wb") as f:
        f.write(content)
    return stored_filename, file_size, file.mime_type


def _delete_file(filename: str) -> None:
    """Remove a file from disk or Cloudinary if it exists."""
    # If it's a Cloudinary URL, delete from Cloudinary
    if filename.startswith("http") and settings.cloudinary_configured:
        try:
            # Extract public_id from Cloudinary URL
            # URL format: https://res.cloudinary.com/{cloud}/image/upload/v1234/digitallink_assets/xxx.ext
            parts = filename.split("/digitallink_assets/")
            if len(parts) > 1:
                public_id = "digitallink_assets/" + parts[1].split(".")[0]
                cloudinary.uploader.destroy(public_id)
        except Exception:
            pass  # Best effort
        return
    # Fallback: delete from local disk
    path = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(path):
        os.remove(path)


# ────────────────────────────────────────────────────────────
#  POST  /api/assets/upload
# ────────────────────────────────────────────────────────────
@router.post(
    "/upload",
    response_model=AssetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a new design asset",
)
async def upload_asset(
    file: UploadFile = File(..., description="The design file to upload"),
    title: str = Form(..., min_length=1, max_length=200),
    category: str = Form(..., description="One of: logos, posters, signage, banners, cards, branding"),
    description: Optional[str] = Form(None, max_length=2000),
    tags: Optional[str] = Form(None, description="Comma-separated tags"),
    colors: Optional[str] = Form(None, description="Comma-separated hex colors, e.g. #E31E24,#1a1c1c"),
    is_published: bool = Form(True),
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Upload a new design asset with metadata.

    **Headers:** `Authorization: Bearer <token>`

    **Multipart form data:**
    - `file` — the design file (png, jpg, jpeg, gif, webp, svg, pdf, ai, eps, psd)
    - `title` — asset title (required, max 200 chars)
    - `category` — one of: logos, posters, signage, banners, cards, branding
    - `description` — optional, max 2000 chars
    - `tags` — optional, comma-separated
    - `colors` — optional, comma-separated hex colors
    - `is_published` — optional, defaults to true

    **Response (201):** The created asset object.

    **Errors:**
    - 400: Invalid file type or missing required fields
    - 401: Not authenticated
    - 413: File exceeds size limit
    """
    # Validate category
    category_lower = category.lower().strip()
    if category_lower not in set(ASSET_CATEGORIES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid category '{category}'. Must be one of: {', '.join(ASSET_CATEGORIES)}",
        )

    # Validate and save file
    ext = _validate_file_extension(file.filename or "")
    stored_filename, file_size, mime_type = _save_upload(file, ext)

    # Create asset record
    asset = Asset(
        title=title.strip(),
        description=description.strip() if description else None,
        category=category_lower,
        tags=tags.strip() if tags else None,
        colors=colors.strip() if colors else None,
        filename=stored_filename,
        original_filename=file.filename or stored_filename,
        file_extension=ext,
        file_size_bytes=file_size,
        mime_type=mime_type,
        is_published=is_published,
        uploaded_by_id=admin.id,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)

    return AssetResponse.model_validate(asset.to_dict())


# ────────────────────────────────────────────────────────────
#  GET  /api/assets
# ────────────────────────────────────────────────────────────
@router.get(
    "",
    response_model=AssetListResponse,
    summary="List assets with filtering and pagination",
)
def list_assets(
    category: Optional[str] = Query(None, description="Filter by category"),
    search: Optional[str] = Query(None, description="Search in title and description"),
    is_published: Optional[bool] = Query(None, description="Filter by published status"),
    page: int = Query(1, ge=1, description="Page number (starts at 1)"),
    per_page: int = Query(20, ge=1, le=100, description="Items per page (max 100)"),
    token: Optional[str] = Query(None, include_in_schema=False),
    authorization: Optional[str] = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db),
):
    """
    List assets with optional filtering by category, search, and pagination.

    **Public access:** When `is_published=true`, no authentication is required.
    **Admin access:** With a valid JWT token, all assets are returned.

    **Query params:**
    - `category` — one of: logos, posters, signage, banners, cards, branding
    - `search` — search term for title/description
    - `is_published` — true/false
    - `page` — page number (default 1)
    - `per_page` — items per page (default 20, max 100)

    **Response (200):**
    ```
    {
      "total": 42,
      "page": 1,
      "per_page": 20,
      "total_pages": 3,
      "assets": [...]
    }
    ```
    """
    # Determine if requester is authenticated
    admin = None
    if authorization:
        try:
            payload = decode_access_token(authorization)
            username = payload.get("sub")
            if username:
                from sqlalchemy.orm import Session as _Session
                admin = db.query(AdminUser).filter(AdminUser.username == username, AdminUser.is_active == True).first()
        except Exception:
            pass

    # If not filtering for published-only and not authenticated, require auth
    if is_published is not True and admin is None:
        from fastapi import HTTPException as _HTTPException
        from starlette import status as _status
        raise _HTTPException(
            status_code=_status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    query = db.query(Asset)

    # Non-admin users can only see published assets
    if admin is None:
        query = query.filter(Asset.is_published == True)

    # Filter by category
    if category:
        category_lower = category.lower().strip()
        if category_lower not in set(ASSET_CATEGORIES):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid category. Must be one of: {', '.join(ASSET_CATEGORIES)}",
            )
        query = query.filter(Asset.category == category_lower)

    # Filter by published status
    if is_published is not None:
        query = query.filter(Asset.is_published == is_published)

    # Search
    if search:
        search_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Asset.title.ilike(search_term),
                Asset.description.ilike(search_term),
                Asset.tags.ilike(search_term),
            )
        )

    # Order by most recent first
    query = query.order_by(Asset.created_at.desc())

    # Count total (before pagination)
    total = query.count()
    total_pages = (total + per_page - 1) // per_page

    # Paginate
    offset = (page - 1) * per_page
    assets = query.offset(offset).limit(per_page).all()

    return AssetListResponse(
        total=total,
        page=page,
        per_page=per_page,
        total_pages=total_pages,
        assets=[AssetResponse.model_validate(a.to_dict()) for a in assets],
    )


# ────────────────────────────────────────────────────────────
#  GET  /api/assets/{asset_id}
# ────────────────────────────────────────────────────────────
@router.get(
    "/{asset_id}",
    response_model=AssetResponse,
    summary="Get a single asset by ID",
)
def get_asset(
    asset_id: int,
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Retrieve a single asset by its ID.

    **Headers:** `Authorization: Bearer <token>`

    **Errors:**
    - 404: Asset not found
    """
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset with ID {asset_id} not found",
        )
    return AssetResponse.model_validate(asset.to_dict())


# ────────────────────────────────────────────────────────────
#  GET  /api/assets/{asset_id}/file
# ────────────────────────────────────────────────────────────
@router.get(
    "/{asset_id}/file",
    summary="Download the original file for an asset",
)
def download_asset_file(
    asset_id: int,
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Download the original uploaded file for an asset.

    **Headers:** `Authorization: Bearer <token>`

    **Errors:**
    - 404: Asset or file not found on disk
    """
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset with ID {asset_id} not found",
        )

    # If stored as a Cloudinary URL, redirect to it
    if asset.filename.startswith("http"):
        from fastapi.responses import RedirectResponse
        return RedirectResponse(url=asset.filename)

    file_path = os.path.join(UPLOAD_DIR, asset.filename)
    if not os.path.exists(file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found on disk. The record may be orphaned.",
        )

    return FileResponse(
        path=file_path,
        filename=asset.original_filename,
        media_type=asset.mime_type or "application/octet-stream",
    )


# ────────────────────────────────────────────────────────────
#  PUT  /api/assets/{asset_id}
# ────────────────────────────────────────────────────────────
@router.put(
    "/{asset_id}",
    response_model=AssetResponse,
    summary="Update asset metadata",
)
def update_asset(
    asset_id: int,
    body: AssetUpdate,
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Update an asset's metadata (title, description, category, tags, colors, is_published).
    All fields are optional — only provided fields are updated.

    **Headers:** `Authorization: Bearer <token>`

    **Errors:**
    - 404: Asset not found
    - 400: Invalid category
    """
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset with ID {asset_id} not found",
        )

    update_data = body.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if field == "category" and value is not None:
            value = value.lower().strip()
        if field in ("title", "description", "tags", "colors") and value is not None:
            value = value.strip() if value else value
        setattr(asset, field, value)

    db.commit()
    db.refresh(asset)

    return AssetResponse.model_validate(asset.to_dict())


# ────────────────────────────────────────────────────────────
#  DELETE  /api/assets/{asset_id}
# ────────────────────────────────────────────────────────────
@router.delete(
    "/{asset_id}",
    response_model=MessageResponse,
    summary="Delete an asset and its file",
)
def delete_asset(
    asset_id: int,
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Delete an asset record and remove the file from disk.

    **Headers:** `Authorization: Bearer <token>`

    **Errors:**
    - 404: Asset not found
    """
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset with ID {asset_id} not found",
        )

    # Delete file from disk
    _delete_file(asset.filename)

    # Delete record from DB
    db.delete(asset)
    db.commit()

    return MessageResponse(
        message="Asset deleted successfully",
        detail=f"Asset '{asset.title}' (ID {asset_id}) and its file have been removed.",
    )


# ────────────────────────────────────────────────────────────
#  GET  /api/assets/categories/summary
# ────────────────────────────────────────────────────────────
@router.get(
    "/categories/summary",
    summary="Get asset counts per category",
)
def category_summary(
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Returns a count of assets in each category.

    **Headers:** `Authorization: Bearer <token>`

    **Response:**
    ```
    [
      {"category": "logos", "count": 12},
      {"category": "posters", "count": 8},
      ...
    ]
    ```
    """
    results = (
        db.query(Asset.category, func.count(Asset.id))
        .group_by(Asset.category)
        .all()
    )
    # Ensure all categories are represented even if zero
    counts = {cat: 0 for cat in ASSET_CATEGORIES}
    for cat, count in results:
        counts[cat] = count

    return [{"category": cat, "count": counts[cat]} for cat in ASSET_CATEGORIES]
