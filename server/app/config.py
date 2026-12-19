from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    database_url: str = (
        "postgresql+psycopg://account:account@localhost:5432/account_book"
    )
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    logto_endpoint: str = "https://your-tenant.logto.app"
    logto_jwks_url: str = ""
    logto_audience: str = "https://api.money.local"
    logto_issuer: str = ""
    logto_webhook_secret: str = ""

    minio_endpoint: str = "http://localhost:9000"
    minio_public_endpoint: str = "http://localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "vouchers"
    minio_region: str = "us-east-1"

    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-flash"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def jwks_url(self) -> str:
        if self.logto_jwks_url:
            return self.logto_jwks_url
        base = self.logto_endpoint.rstrip("/")
        return f"{base}/oidc/jwks"

    @property
    def logto_fetch_endpoint(self) -> str:
        """出站请求把 localhost 换成 127.0.0.1，避免连不上 Docker 绑定。"""
        endpoint = self.logto_endpoint.rstrip("/")
        if "://localhost" in endpoint:
            return endpoint.replace("://localhost", "://127.0.0.1")
        return endpoint

    @property
    def issuer(self) -> str:
        if self.logto_issuer:
            return self.logto_issuer
        return f"{self.logto_endpoint.rstrip('/')}/oidc"

    @property
    def issuers(self) -> list[str]:
        """Accept both localhost and 127.0.0.1 — Windows may mix them."""
        primary = self.issuer
        aliases = {
            primary,
            primary.replace("://localhost", "://127.0.0.1"),
            primary.replace("://127.0.0.1", "://localhost"),
        }
        return [i for i in aliases if i]


@lru_cache
def get_settings() -> Settings:
    return Settings()
