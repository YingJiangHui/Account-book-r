from __future__ import annotations

from typing import BinaryIO

import boto3
from botocore.client import Config

from app.config import Settings, get_settings
from app.utils.ulid import new_ulid


class VoucherStorageService:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or get_settings()
        self._client = boto3.client(
            "s3",
            endpoint_url=self.settings.minio_endpoint,
            aws_access_key_id=self.settings.minio_access_key,
            aws_secret_access_key=self.settings.minio_secret_key,
            region_name=self.settings.minio_region,
            config=Config(signature_version="s3v4"),
        )
        self._public_client = boto3.client(
            "s3",
            endpoint_url=self.settings.minio_public_endpoint,
            aws_access_key_id=self.settings.minio_access_key,
            aws_secret_access_key=self.settings.minio_secret_key,
            region_name=self.settings.minio_region,
            config=Config(signature_version="s3v4"),
        )

    def ensure_bucket(self) -> None:
        try:
            self._client.head_bucket(Bucket=self.settings.minio_bucket)
        except Exception:
            self._client.create_bucket(Bucket=self.settings.minio_bucket)

    def build_object_key(self, user_id: str, voucher_id: str) -> str:
        return f"{user_id}/{voucher_id}"

    def presign_put(
        self,
        object_key: str,
        content_type: str = "image/jpeg",
        expires_in: int = 3600,
    ) -> str:
        return self._public_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.settings.minio_bucket,
                "Key": object_key,
                "ContentType": content_type,
            },
            ExpiresIn=expires_in,
        )

    def upload_fileobj(
        self,
        object_key: str,
        fileobj: BinaryIO,
        content_type: str = "image/jpeg",
    ) -> None:
        self._client.upload_fileobj(
            fileobj,
            self.settings.minio_bucket,
            object_key,
            ExtraArgs={"ContentType": content_type},
        )

    def new_voucher_id(self) -> str:
        return new_ulid()
