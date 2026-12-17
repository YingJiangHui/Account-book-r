from __future__ import annotations

import time
from typing import Any

import httpx
import jwt
from fastapi import HTTPException, status
from jwt import PyJWKClient

from app.config import Settings, get_settings

_jwks_client: PyJWKClient | None = None
_jwks_fetched_at = 0.0
_JWKS_TTL_SEC = 3600


def _get_jwks_client(settings: Settings) -> PyJWKClient:
    global _jwks_client, _jwks_fetched_at
    now = time.time()
    if _jwks_client is None or now - _jwks_fetched_at > _JWKS_TTL_SEC:
        _jwks_client = PyJWKClient(settings.jwks_url, cache_keys=True)
        _jwks_fetched_at = now
    return _jwks_client


def verify_access_token(token: str, settings: Settings | None = None) -> dict[str, Any]:
    settings = settings or get_settings()
    try:
        client = _get_jwks_client(settings)
        signing_key = client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256", "ES384", "ES512"],
            audience=settings.logto_audience,
            issuer=settings.issuers,
            options={"require": ["exp", "sub"]},
        )
        # API Resource JWT 通常不含 email；尽量用 UserInfo 补齐（失败不阻断鉴权）
        if not extract_email(payload):
            email = _fetch_email_from_userinfo(token, settings)
            if email:
                payload = {**payload, "email": email}
        return payload
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except (httpx.HTTPError, Exception) as exc:
        # JWKS fetch / unexpected
        if isinstance(exc, HTTPException):
            raise
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to verify token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def _fetch_email_from_userinfo(
    access_token: str, settings: Settings
) -> str | None:
    endpoint = settings.logto_endpoint.rstrip("/")
    try:
        with httpx.Client(timeout=5.0) as client:
            res = client.get(
                f"{endpoint}/oidc/me",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        if res.status_code != 200:
            return None
        data = res.json()
        email = data.get("email")
        if isinstance(email, str) and email.strip():
            return email.strip().lower()
    except Exception:
        return None
    return None


def extract_email(claims: dict[str, Any]) -> str | None:
    email = claims.get("email")
    if isinstance(email, str) and email.strip():
        return email.strip().lower()
    # Logto sometimes nests profile claims
    for key in ("emails", "email_verified"):
        val = claims.get(key)
        if isinstance(val, list) and val:
            first = val[0]
            if isinstance(first, str):
                return first.strip().lower()
    return None
