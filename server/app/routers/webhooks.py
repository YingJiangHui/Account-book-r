from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db
from app.repositories.user import UserRepository
from app.services.user import UserService

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.post("/logto")
async def logto_webhook(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    """
    Logto user lifecycle webhook.
    Verifies optional shared secret via Authorization: Bearer <secret>.
    Upserts user by logto sub / email when Data.User is present.
    """
    if settings.logto_webhook_secret:
        expected = f"Bearer {settings.logto_webhook_secret}"
        if authorization != expected:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid webhook secret",
            )

    payload = await request.json()
    event = payload.get("event") or payload.get("type") or ""
    data = payload.get("data") or payload.get("user") or {}

    # Support both flat and nested Logto shapes
    user_data = data.get("user") if isinstance(data.get("user"), dict) else data
    sub = user_data.get("id") or user_data.get("sub")
    email = user_data.get("primaryEmail") or user_data.get("email")

    if not sub:
        return {"ok": True, "ignored": True, "reason": "no user id"}

    claims = {"sub": str(sub)}
    if email:
        claims["email"] = str(email)

    if "User.Data.Deleted" in str(event) or event == "User.Deleted":
        repo = UserRepository(db)
        user = repo.get_by_logto_sub(str(sub))
        if user:
            # soft-style: clear email, keep row for FK integrity
            user.email = None
            repo.save(user)
        return {"ok": True, "deleted": True}

    user = UserService(db).resolve_or_create(claims)
    return {"ok": True, "userId": user.id, "event": event}
