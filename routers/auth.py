"""
Authentication router: login, logout, session check, password change.

All endpoints are prefixed with /api/auth.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import AdminUser
from schemas import (
    LoginRequest, TokenResponse, AdminInfo,
    ChangePasswordRequest, MessageResponse,
)
from security import (
    hash_password, verify_password,
    create_access_token, get_current_admin,
)
from config import get_settings

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


# ────────────────────────────────────────────────────────────
#  POST  /api/auth/login
# ────────────────────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse, summary="Admin login")
def login(body: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate an admin user and return a JWT access token.

    **Request body:**
    ```
    {
      "username": "admin",
      "password": "your_password"
    }
    ```

    **Response (200):**
    ```
    {
      "access_token": "eyJ...",
      "token_type": "bearer",
      "expires_in_minutes": 480,
      "admin": { "id": 1, "username": "admin", ... }
    }
    ```

    Returns **401** if credentials are invalid or the account is deactivated.
    """
    user = db.query(AdminUser).filter(AdminUser.username == body.username).first()

    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact the administrator.",
        )

    # Update last_login timestamp
    user.last_login = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(data={"sub": user.username})

    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
        admin=AdminInfo.model_validate(user),
    )


# ────────────────────────────────────────────────────────────
#  POST  /api/auth/logout
# ────────────────────────────────────────────────────────────
@router.post("/logout", response_model=MessageResponse, summary="Admin logout")
def logout(admin: AdminUser = Depends(get_current_admin)):
    """
    Logout endpoint.

    Because JWTs are stateless, the server does not track sessions.
    The client should discard the token. This endpoint exists for
    API completeness and logging purposes.

    **Headers:** `Authorization: Bearer <token>`
    """
    return MessageResponse(
        message="Logged out successfully",
        detail="Please discard the access token on the client side.",
    )


# ────────────────────────────────────────────────────────────
#  GET  /api/auth/me
# ────────────────────────────────────────────────────────────
@router.get("/me", response_model=AdminInfo, summary="Get current admin info")
def get_me(admin: AdminUser = Depends(get_current_admin)):
    """
    Returns the profile of the currently authenticated admin.
    Use this to verify a token is still valid.

    **Headers:** `Authorization: Bearer <token>`
    """
    return AdminInfo.model_validate(admin)


# ────────────────────────────────────────────────────────────
#  PUT  /api/auth/change-password
# ────────────────────────────────────────────────────────────
@router.put(
    "/change-password",
    response_model=MessageResponse,
    summary="Change admin password",
)
def change_password(
    body: ChangePasswordRequest,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """
    Change the current admin's password.

    **Headers:** `Authorization: Bearer <token>`

    **Request body:**
    ```
    {
      "current_password": "old_password",
      "new_password": "new_secure_password"
    }
    ```
    """
    if not verify_password(body.current_password, admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from the current password",
        )

    admin.hashed_password = hash_password(body.new_password)
    db.commit()

    return MessageResponse(message="Password changed successfully")
