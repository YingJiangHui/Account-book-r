from datetime import datetime

from app.schemas.common import CamelModel


class MeResponse(CamelModel):
    id: str
    email: str | None = None
    logto_sub: str
    created_at: datetime
    updated_at: datetime
