"""
DigitalLink Graphics — Backend CMS
FastAPI application entry point.

Run with:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000

API docs available at:
    http://localhost:8000/docs      (Swagger UI)
    http://localhost:8000/redoc     (ReDoc)
"""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import get_settings
from database import Base, engine, SessionLocal
from models import AdminUser, Asset
from security import hash_password
from routers import auth, assets, dashboard

settings = get_settings()


# ── Lifespan: create tables + admin user on startup ───────
@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        existing = db.query(AdminUser).filter(
            AdminUser.username == settings.admin_username
        ).first()
        if not existing:
            admin = AdminUser(
                username=settings.admin_username,
                email=settings.admin_email,
                hashed_password=hash_password(settings.admin_password),
                is_active=True,
                is_superuser=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()

    yield


# ── App instance ───────────────────────────────────────────
app = FastAPI(
    title="DigitalLink Graphics CMS API",
    description="""
    ## Backend API for the DigitalLink Graphics design asset platform.

    ### Authentication
    1. **POST** `/api/auth/login` with username & password to get a JWT token.
    2. Include the token in subsequent requests as:
       `Authorization: Bearer <your_token>`

    ### Asset Management
    - **POST** `/api/assets/upload` — upload a new design asset
    - **GET** `/api/assets` — list assets (filter by category, search, paginate)
    - **GET** `/api/assets/{id}` — get a single asset
    - **PUT** `/api/assets/{id}` — update asset metadata
    - **DELETE** `/api/assets/{id}` — delete an asset and its file
    - **GET** `/api/assets/{id}/file` — download the original file

    ### Dashboard
    - **GET** `/api/dashboard/stats` — aggregated statistics

    ### Supported Asset Categories
    `logos` · `posters` · `signage` · `banners` · `cards` · `branding`
    """,
    version="1.0.0",
    lifespan=lifespan,
)


# ── CORS ───────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",   # React dev server
        "http://localhost:5173",   # Vite dev server
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://localhost:8000",   # Same-origin (FastAPI serves the frontend)
        "http://127.0.0.1:8000",
        "*",                       # Dev convenience — restrict in production
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Mount static file serving for uploads ──────────────────
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# ── Serve the frontend (public website + admin dashboard) ──
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
ADMIN_DIR = os.path.join(BASE_DIR, "admin")

if os.path.isdir(PUBLIC_DIR):
    app.mount("/public", StaticFiles(directory=PUBLIC_DIR, html=True), name="public")
if os.path.isdir(ADMIN_DIR):
    app.mount("/admin", StaticFiles(directory=ADMIN_DIR, html=True), name="admin")


# ── Routers ────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(assets.router)
app.include_router(dashboard.router)


# ── Health check ───────────────────────────────────────────
@app.get("/health", tags=["system"], summary="Health check")
def health_check():
    """Returns 200 if the server is running."""
    return {"status": "healthy", "service": "DigitalLink Graphics CMS"}


# ── Root ───────────────────────────────────────────────────
@app.get("/", include_in_schema=False)
def root():
    """Serve the public website index.html."""
    from fastapi.responses import FileResponse
    index = os.path.join(PUBLIC_DIR, "index.html")
    if os.path.isfile(index):
        return FileResponse(index)
    return {
        "name": "DigitalLink Graphics CMS API",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
        "health": "/health",
    }
