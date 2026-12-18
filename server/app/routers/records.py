from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import AuthContext, get_current_user
from app.schemas.llm import BatchRecordsRequest, BatchRecordsResponse
from app.services.batch_records import BatchRecordsService

router = APIRouter(prefix="/api/records", tags=["records"])


@router.post("/batch", response_model=BatchRecordsResponse)
def batch_create_records(
    body: BatchRecordsRequest,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BatchRecordsResponse:
    return BatchRecordsService(db).create_many(auth.user.id, body)
