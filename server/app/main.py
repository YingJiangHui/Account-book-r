from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import llm, me, records, sync, vouchers, webhooks

settings = get_settings()

app = FastAPI(
    title="Account Book Sync API",
    version="0.1.0",
    description="Personal ledger sync (Logto auth, LWW, MinIO vouchers)",
)

# 统一 CORS：所有路由（含 /api/me、/api/sync/*）共用；预检与正常/业务错误响应会带 ACAO
# 注意：未捕获异常的裸 500 由 Starlette ServerErrorMiddleware 生成，不会带 CORS 头
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

app.include_router(me.router)
app.include_router(sync.router)
app.include_router(vouchers.router)
app.include_router(webhooks.router)
app.include_router(llm.router)
app.include_router(records.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
