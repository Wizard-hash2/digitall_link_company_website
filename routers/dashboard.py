"""
Dashboard router: aggregated stats for the admin overview.

All endpoints are prefixed with /api/dashboard and require authentication.
"""

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Asset, AdminUser, ASSET_CATEGORIES
from schemas import DashboardStats, CategoryStat, AssetResponse
from security import get_current_admin

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


# ────────────────────────────────────────────────────────────
#  GET  /api/dashboard/stats
# ────────────────────────────────────────────────────────────
@router.get("/stats", response_model=DashboardStats, summary="Get dashboard statistics")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    """
    Returns aggregated statistics for the admin dashboard:
    - Total / published / unpublished asset counts
    - Total admin users
    - Per-category counts
    - 5 most recent uploads

    **Headers:** `Authorization: Bearer <token>`
    """
    # Total counts
    total_assets = db.query(func.count(Asset.id)).scalar() or 0
    published = db.query(func.count(Asset.id)).filter(Asset.is_published == True).scalar() or 0
    unpublished = total_assets - published
    total_admins = db.query(func.count(AdminUser.id)).scalar() or 0

    # Per-category counts
    cat_results = (
        db.query(Asset.category, func.count(Asset.id))
        .group_by(Asset.category)
        .all()
    )
    cat_map = {cat: 0 for cat in ASSET_CATEGORIES}
    for cat, count in cat_results:
        cat_map[cat] = count

    categories = [
        CategoryStat(category=cat, count=cat_map[cat])
        for cat in ASSET_CATEGORIES
    ]

    # Recent uploads (5 most recent)
    recent = (
        db.query(Asset)
        .order_by(Asset.created_at.desc())
        .limit(5)
        .all()
    )

    return DashboardStats(
        total_assets=total_assets,
        published_assets=published,
        unpublished_assets=unpublished,
        total_admins=total_admins,
        categories=categories,
        recent_uploads=[AssetResponse.model_validate(a.to_dict()) for a in recent],
    )
