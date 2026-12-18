# Account Book Sync API

Personal sync backend for Account-book-r: FastAPI + SQLAlchemy 2 + Alembic + Postgres + MinIO.

This version covers **personal sync only** (no shared ledgers, OCR, or AI).

## Stack

- FastAPI / Uvicorn
- SQLAlchemy 2 + Alembic
- Postgres 16
- MinIO (voucher object storage)
- Logto JWT (JWKS) auth — audience `https://api.money.local`

## Quick start (Docker)

```bash
cd server
cp .env.example .env
# edit LOGTO_* to match your Logto tenant
docker compose up --build
```

- API: http://localhost:8000  
- Health: http://localhost:8000/health  
- OpenAPI: http://localhost:8000/docs  
- MinIO console: http://localhost:9001 (`minioadmin` / `minioadmin`)

Migrations run automatically on API container start (`alembic upgrade head`).

## Local (without Docker API)

1. Start Postgres + MinIO:

```bash
docker compose up -d postgres minio minio-init
```

2. Python env:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# set DATABASE_URL to localhost, MINIO_ENDPOINT to http://localhost:9000
```

3. Migrate & run:

```bash
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Auth

Clients send `Authorization: Bearer <Logto access token>`.

- JWKS: `{LOGTO_ENDPOINT}/oidc/jwks` (or `LOGTO_JWKS_URL`)
- Audience: `LOGTO_AUDIENCE` (default `https://api.money.local`)
- On first request, user is created/resolved by `logto_sub` or `email`.

Full auth notes (login, logout, Passkey entry, vs wisdom D1): [docs/auth/AUTH.md](../docs/auth/AUTH.md).

## Endpoints

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/me` | Current user |
| POST | `/api/sync/push` | Push local changes (field-level LWW). Optional `Idempotency-Key` |
| GET | `/api/sync/pull?since=` | Pull changes since ISO timestamp |
| POST | `/api/vouchers/upload` | Multipart file **or** `presign=true` for PUT URL |
| POST | `/api/webhooks/logto` | Logto user webhook (`Authorization: Bearer <LOGTO_WEBHOOK_SECRET>`) |

### Sync model

- All business PKs are **client ULID strings**.
- Soft delete via `deleted_at`.
- Amounts are `Numeric` / `Decimal` (floats rejected).
- Field-level LWW uses per-field `fieldClocks`; falls back to entity `updatedAt`.

### Voucher upload examples

Multipart:

```bash
curl -X POST http://localhost:8000/api/vouchers/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@receipt.jpg" \
  -F "content_type=image/jpeg"
```

Presign:

```bash
curl -X POST http://localhost:8000/api/vouchers/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "presign=true" \
  -F "content_type=image/jpeg"
```

## Layout

```
server/
  app/
    main.py
    config.py
    db.py
    deps.py
    models/
    schemas/
    repositories/
    services/
    routers/
  alembic/
  docker-compose.yml
  Dockerfile
  requirements.txt
  .env.example
```
