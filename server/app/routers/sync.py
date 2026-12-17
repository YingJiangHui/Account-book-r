from __future__ import annotations

import json
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import AuthContext, get_current_user, optional_idempotency_key
from app.models.idempotency import IdempotencyKey
from app.repositories.idempotency import IdempotencyRepository
from app.schemas.sync import PushRequest, PushResponse
from app.services.sync import SyncService
from app.utils.ulid import new_ulid

router = APIRouter(prefix="/api/sync", tags=["sync"])


@router.post("/push", response_model=PushResponse)
def sync_push(
    body: PushRequest,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    idem_key: Annotated[str | None, Depends(optional_idempotency_key)],
) -> Any:
    idem_repo = IdempotencyRepository(db)
    if idem_key:
        existing = idem_repo.get(auth.user.id, idem_key)
        if existing:
            return json.loads(existing.response_json)

    try:
        result = SyncService(db).push(auth.user.id, body)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    if idem_key:
        payload = result.model_dump(by_alias=True, mode="json")
        idem_repo.save(
            IdempotencyKey(
                id=new_ulid(),
                user_id=auth.user.id,
                key=idem_key,
                response_json=json.dumps(payload),
            )
        )
    return result


@router.get("/pull")
def sync_pull(
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    since: Annotated[datetime | None, Query()] = None,
) -> dict[str, Any]:
    return SyncService(db).pull(auth.user.id, since)
