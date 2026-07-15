# DigitalLink Graphics — Backend CMS

A production-ready FastAPI backend for managing design assets (logos, posters, signage, banners, business cards, branding materials) with JWT authentication and a MySQL database.

## Tech Stack

| Component       | Technology                          |
|-----------------|-------------------------------------|
| Framework       | FastAPI 0.115                       |
| Database        | MySQL 8.0+                          |
| ORM             | SQLAlchemy 2.0                      |
| Auth            | JWT (python-jose) + bcrypt (passlib)|
| Validation      | Pydantic 2.10                       |
| Server          | Uvicorn                             |
| Migrations      | Alembic (included, configure later) |

## Project Structure

```
digitallink_backend/
├── main.py              # FastAPI app entry point, CORS, router registration
├── config.py            # Settings from env vars (pydantic-settings)
├── database.py          # SQLAlchemy engine & session factory
├── models.py            # ORM models: AdminUser, Asset
├── schemas.py           # Pydantic request/response schemas
├── security.py          # Password hashing, JWT, auth dependency
├── init_db.py           # Create tables + bootstrap admin user
├── requirements.txt     # Python dependencies
├── .env.example         # Environment variable template
├── routers/
│   ├── __init__.py
│   ├── auth.py          # /api/auth/* — login, logout, me, change-password
│   ├── assets.py        # /api/assets/* — upload, list, get, update, delete
│   └── dashboard.py     # /api/dashboard/* — stats
└── uploads/             # Uploaded asset files (gitignored)
```

## Quick Start

### 1. Prerequisites

- Python 3.11+
- MySQL 8.0+ running locally or remotely

### 2. Create the database

```sql
CREATE DATABASE digitallink_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'digitallink'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON digitallink_db.* TO 'digitallink'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Install dependencies

```bash
cd digitallink_backend
python -m venv venv
source venv/bin/activate    # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 4. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set:
- `DATABASE_URL` — your MySQL connection string
- `SECRET_KEY` — generate with `python -c "import secrets; print(secrets.token_hex(32))"`
- `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — bootstrap admin credentials

### 5. Initialize the database

```bash
python init_db.py
```

This creates all tables and the first admin user.

### 6. Run the server

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 7. Open the API docs

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

---

## API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint              | Auth | Description                          |
|--------|-----------------------|------|--------------------------------------|
| POST   | `/api/auth/login`     | No   | Login with username & password → JWT |
| POST   | `/api/auth/logout`    | Yes  | Logout (client discards token)       |
| GET    | `/api/auth/me`        | Yes  | Get current admin profile            |
| PUT    | `/api/auth/change-password` | Yes | Change password                |

#### Login Example

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "your_password"}'
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "expires_in_minutes": 480,
  "admin": {
    "id": 1,
    "username": "admin",
    "email": "admin@digitallink.graphics",
    "is_active": true,
    "is_superuser": true,
    "last_login": "2025-07-11T09:50:00"
  }
}
```

### Assets (`/api/assets`)

All asset endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint                    | Description                          |
|--------|-----------------------------|--------------------------------------|
| POST   | `/api/assets/upload`        | Upload a new asset (multipart form)  |
| GET    | `/api/assets`               | List assets (filter, search, paginate)|
| GET    | `/api/assets/{id}`          | Get a single asset                   |
| GET    | `/api/assets/{id}/file`     | Download the original file           |
| PUT    | `/api/assets/{id}`          | Update asset metadata                |
| DELETE | `/api/assets/{id}`          | Delete asset + file                  |
| GET    | `/api/assets/categories/summary` | Count per category             |

#### Upload Example

```bash
curl -X POST http://localhost:8000/api/assets/upload \
  -H "Authorization: Bearer <your_token>" \
  -F "file=@logo_design.png" \
  -F "title=Apex Fitness Logo" \
  -F "category=logos" \
  -F "description=Bold geometric logo for gym chain" \
  -F "tags=fitness,gym,geometric" \
  -F "colors=#E31E24,#0a0a0a" \
  -F "is_published=true"
```

#### List with Filters

```bash
# Filter by category
curl http://localhost:8000/api/assets?category=logos&page=1&per_page=10 \
  -H "Authorization: Bearer <your_token>"

# Search
curl "http://localhost:8000/api/assets?search=fitness" \
  -H "Authorization: Bearer <your_token>"
```

#### Update Example

```bash
curl -X PUT http://localhost:8000/api/assets/1 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated Title", "is_published": false}'
```

#### Delete Example

```bash
curl -X DELETE http://localhost:8000/api/assets/1 \
  -H "Authorization: Bearer <token>"
```

### Dashboard (`/api/dashboard`)

| Method | Endpoint              | Description                          |
|--------|-----------------------|--------------------------------------|
| GET    | `/api/dashboard/stats`| Aggregated stats + recent uploads    |

### System

| Method | Endpoint   | Description              |
|--------|------------|--------------------------|
| GET    | `/health`  | Health check             |
| GET    | `/`        | API info & doc links     |

---

## Asset Categories

The 6 core categories (matching the frontend portfolio filters):

| Category    | Description                          |
|-------------|--------------------------------------|
| `logos`     | Logo designs                         |
| `posters`   | Posters and event flyers             |
| `signage`   | Storefront and wayfinding signage    |
| `banners`   | Roll-up and pull-up banners          |
| `cards`     | Business cards                       |
| `branding`  | Full brand identity kits             |

## Database Schema

### `admin_users`

| Column           | Type         | Notes                          |
|------------------|--------------|--------------------------------|
| id               | INT AUTO_INC | Primary key                    |
| username         | VARCHAR(50)  | Unique, indexed                |
| email            | VARCHAR(255) | Unique, indexed                |
| hashed_password  | VARCHAR(255) | bcrypt hash                    |
| is_active        | BOOLEAN      | Default true                   |
| is_superuser     | BOOLEAN      | Default false                  |
| created_at       | DATETIME     | Auto-set on insert             |
| last_login       | DATETIME     | Updated on login               |

### `assets`

| Column              | Type         | Notes                              |
|---------------------|--------------|------------------------------------|
| id                  | INT AUTO_INC | Primary key                        |
| title               | VARCHAR(200) | Required                           |
| description         | TEXT         | Optional                           |
| category            | ENUM         | logos/posters/signage/banners/cards/branding |
| tags                | VARCHAR(500) | Comma-separated                    |
| colors              | VARCHAR(200) | Comma-separated hex colors         |
| filename            | VARCHAR(255) | Stored filename (UUID.ext)         |
| original_filename   | VARCHAR(255) | Original upload name               |
| file_extension      | VARCHAR(10)  | Lowercase ext without dot          |
| file_size_bytes     | INT          | File size in bytes                 |
| mime_type           | VARCHAR(100) | MIME type from upload              |
| is_published        | BOOLEAN      | Default true                       |
| uploaded_by_id      | INT          | FK → admin_users.id                |
| created_at          | DATETIME     | Auto-set on insert                 |
| updated_at          | DATETIME     | Auto-updated on modify             |

## Security Features

- **Password hashing:** bcrypt via passlib
- **JWT tokens:** HS256 signed, 8-hour expiry (configurable)
- **Auth middleware:** `get_current_admin` dependency on all protected routes
- **CORS:** Configurable allowed origins (defaults to common dev ports)
- **File upload validation:** Extension whitelist, size limit (default 10 MB)
- **Input validation:** Pydantic schemas on every endpoint
- **SQL injection protection:** SQLAlchemy parameterized queries

## Configuration

All settings are in `.env` (see `.env.example`):

| Variable                    | Default                  | Description                     |
|-----------------------------|--------------------------|---------------------------------|
| `DATABASE_URL`              | —                        | MySQL connection string         |
| `SECRET_KEY`                | —                        | JWT signing key (use random)    |
| `JWT_ALGORITHM`             | HS256                    | JWT algorithm                   |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | 480                    | Token expiry (8 hours)          |
| `MAX_UPLOAD_SIZE_MB`        | 10                       | Max upload file size            |
| `ALLOWED_EXTENSIONS`        | png,jpg,...              | Allowed file types              |
| `ADMIN_USERNAME`            | admin                    | Bootstrap admin username        |
| `ADMIN_EMAIL`               | admin@digitallink...     | Bootstrap admin email           |
| `ADMIN_PASSWORD`            | ChangeMeNow!2025         | Bootstrap admin password        |

## Production Deployment Notes

1. **Use Alembic migrations** instead of `create_all()`:
   ```bash
   alembic init alembic
   alembic revision --autogenerate -m "initial"
   alembic upgrade head
   ```

2. **Set secure env vars:** Use a proper secrets manager, not a committed `.env`.

3. **Run behind a reverse proxy** (nginx/caddy) with TLS.

4. **Restrict CORS** to your actual frontend domain.

5. **Use a production server:**
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
   ```

6. **Store uploads on object storage** (S3/GCS) for horizontal scaling — replace `_save_upload` and `_delete_file` with storage SDK calls.

7. **Add rate limiting** with `slowapi` or a reverse proxy.

8. **Rotate JWT secret** periodically and implement token refresh.
