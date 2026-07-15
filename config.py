"""
Central configuration module.

All settings are read from environment variables (or a .env file)
via pydantic-settings so the app never hard-codes secrets.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Database — supports both MySQL (local) and PostgreSQL (Render/cloud)
    database_url: str = "mysql+pymysql://digitallink:password@localhost:3306/digitallink_db"

    # Security
    secret_key: str = "dev-insecure-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 480  # 8 hours

    # Uploads
    max_upload_size_mb: int = 10
    allowed_extensions: str = "png,jpg,jpeg,gif,webp,svg,pdf,ai,eps,psd"

    # Admin bootstrap (used by init_db.py only)
    admin_username: str = "admin"
    admin_email: str = "admin@digitallink.graphics"
    admin_password: str = "2025"

    # Cloudinary (image hosting)
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""

    @property
    def cloudinary_configured(self) -> bool:
        return bool(self.cloudinary_cloud_name and self.cloudinary_api_key and self.cloudinary_api_secret)

    @property
    def allowed_extensions_set(self) -> set[str]:
        return {ext.strip().lower() for ext in self.allowed_extensions.split(",")}

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
