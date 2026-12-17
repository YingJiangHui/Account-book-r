from typing import Annotated

from fastapi import APIRouter, Depends

from app.deps import AuthContext, get_current_user
from app.schemas.user import MeResponse

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me", response_model=MeResponse)
def get_me(auth: Annotated[AuthContext, Depends(get_current_user)]) -> MeResponse:
    user = auth.user
    return MeResponse(
        id=user.id,
        email=user.email,
        logto_sub=user.logto_sub,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )
