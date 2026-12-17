from app.schemas.common import CamelModel


class VoucherUploadResponse(CamelModel):
    id: str
    object_key: str
    upload_url: str | None = None
    content_type: str = "image/jpeg"
