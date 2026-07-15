"""
Database initialisation script.

Creates all tables and bootstraps the first admin user from
environment variables (or .env file).

Usage:
    python init_db.py
"""

from database import Base, engine, SessionLocal
from models import AdminUser, Asset
from security import hash_password
from config import get_settings

settings = get_settings()


def init_database():
    """Create all tables and the bootstrap admin user."""
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("  ✓ Tables created")

    db = SessionLocal()
    try:
        # Check if admin already exists
        existing = db.query(AdminUser).filter(
            AdminUser.username == settings.admin_username
        ).first()

        if existing:
            print(f"  ✓ Admin user '{settings.admin_username}' already exists — skipping")
        else:
            admin = AdminUser(
                username=settings.admin_username,
                email=settings.admin_email,
                hashed_password=hash_password(settings.admin_password),
                is_active=True,
                is_superuser=True,
            )
            db.add(admin)
            db.commit()
            print(f"  ✓ Admin user '{settings.admin_username}' created")
            print(f"    Email: {settings.admin_email}")
            print(f"    Password: (from ADMIN_PASSWORD env var)")
            print()
            print("  ⚠  CHANGE THE DEFAULT PASSWORD IMMEDIATELY after first login!")
    finally:
        db.close()

    print()
    print("Database initialisation complete.")
    print()
    print("Next steps:")
    print("  1. Copy .env.example to .env and update the values")
    print("  2. Run: uvicorn main:app --reload")
    print("  3. Open: http://localhost:8000/docs")


if __name__ == "__main__":
    init_database()
