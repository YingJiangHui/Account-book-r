from typing import Annotated

from fastapi import APIRouter, Depends

from app.deps import AuthContext, get_current_user
from app.config import Settings, get_settings
from app.schemas.llm import LlmExtractRequest, LlmExtractResponse
from app.services.llm import LlmService

router = APIRouter(prefix="/api/llm", tags=["llm"])


@router.post("/extract", response_model=LlmExtractResponse)
def extract_bookkeeping(
    body: LlmExtractRequest,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> LlmExtractResponse:
    _ = auth
    return LlmService(settings).extract(body)
