from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import AuthContext, get_current_user
from app.models.voucher import Voucher
from app.schemas.voucher import VoucherUploadResponse
from app.services.voucher_storage import VoucherStorageService
from app.utils.timeutil import utcnow

router = APIRouter(prefix="/api/vouchers", tags=["vouchers"])


@router.post("/upload", response_model=VoucherUploadResponse)
async def upload_voucher(
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[UploadFile | None, File()] = None,
    content_type: Annotated[str, Form()] = "image/jpeg",
    voucher_id: Annotated[str | None, Form()] = None,
    presign: Annotated[bool, Form()] = False,
) -> VoucherUploadResponse:
    """
    Multipart upload to MinIO, or return a presigned PUT URL when `presign=true`.
    Stores metadata row with object_key (no blob in Postgres).
    """
    storage = VoucherStorageService()
    storage.ensure_bucket()
    vid = voucher_id or storage.new_voucher_id()
    object_key = storage.build_object_key(auth.user.id, vid)
    now = utcnow()
    ctype = content_type or (file.content_type if file else None) or "image/jpeg"

    if presign or file is None:
        upload_url = storage.presign_put(object_key, ctype)
    else:
        storage.upload_fileobj(object_key, file.file, ctype)
        upload_url = None

    existing = db.get(Voucher, vid)
    if existing and existing.user_id == auth.user.id:
        existing.object_key = object_key
        existing.content_type = ctype
        existing.updated_at = now
        existing.deleted_at = None
        db.add(existing)
    else:
        row = Voucher(
            id=vid,
            user_id=auth.user.id,
            object_key=object_key,
            content_type=ctype,
            created_at=now,
            updated_at=now,
            deleted_at=None,
            field_clocks={
                "object_key": now.isoformat(),
                "content_type": now.isoformat(),
            },
        )
        db.add(row)
    db.commit()

    return VoucherUploadResponse(
        id=vid,
        object_key=object_key,
        upload_url=upload_url,
        content_type=ctype,
    )
