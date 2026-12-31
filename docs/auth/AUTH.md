# 认证 · Logto（账簿）

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 状态 | Logto SPA（Authorization Code + PKCE）；Go API 直验 Logto access token |
| 最后更新 | 2026-12-18 |
| 适用范围 | CRA 前端 `src/lib/sync/*`、`src/views/Mine.tsx`；`server/` FastAPI |
| 关联代码 | `src/lib/sync/auth.ts`、`src/lib/sync/config.ts`、`server/app/services/auth.py` |
| 关联文档 | [server/README.md](../../server/README.md)、[SYNC.md](../sync/SYNC.md) |

**维护说明：** Logto 应用 / audience / 退出或同步鉴权变更时同步更新本文。

---

## 1. 概述

与智慧体、书香共用**同一 Logto 租户**，独立 First-party Application 与 API Resource。

| 项 | 值 |
|----|-----|
| API Resource / audience | `https://api.money.local`（默认） |
| 登录方式 | SPA Authorization Code + PKCE（`offline_access` + `resource`） |
| 业务 Bearer | **Logto access token（JWT）**，不换本库会话 JWT |
| 本库会话白名单 | **无**（与智慧体 D1 不同） |
| 本地数据 | 退出后本地账本仍可用；仅云同步需登录 |

---

## 2. 登录

1. 「我的」→ `beginLogtoLogin()`（`src/lib/sync/auth.ts`）
2. HashRouter 下 redirect 多为 `{origin}/`；从 query / hash 解析 `code`
3. `completeLogtoLoginFromUrl` 换 token（**必须带 `resource`**，否则可能拿到非 JWT）
4. `localStorage`：
   - `ab.sync.accessToken` / `ab.sync.refreshToken` / `ab.sync.expiresAt`
   - `ab.sync.idToken`（联邦退出用）
5. 临近过期时 `ensureAccessToken()` 用 `refresh_token` 续期；失败则清会话

---

## 3. 鉴权（server）

- Go API `internal/auth`：JWKS 验签；audience = `LOGTO_AUDIENCE`
- 按 `logto_sub` / email upsert `users`
- Webhook：`POST /api/webhooks/logto`

客户端：`Authorization: Bearer <Logto AT>`（见 sync API）。

---

## 4. 退出

| 阶段 | 行为 |
|------|------|
| 目标（联邦） | 清本地 token → 跳转 `{endpoint}/oidc/session/end?client_id&post_logout_redirect_uri&id_token_hint` |
| 效果 | 本应用同步登录态清空 + Logto SSO 结束；**不**吊销未到期 AT；他端 token 不受影响 |

本地账本文案可保留「已退出云同步，本地账本仍可用」。

---

## 5. Passkey

统一账号通行密钥在 **Logto Account Center**：

- `{LOGTO_ENDPOINT}/account/passkey/add?redirect=...`
- `{LOGTO_ENDPOINT}/account/passkey/manage?redirect=...`
- 若页面显示「未找到」：先在 Logto Console → Account center **启用 Account API**，并将 `passkey`/`mfa` 设为 Edit，MFA 勾选 WebAuthn

「我的」页在已登录时提供入口；需开启 Account Center。

---

## 6. 与智慧体差异

| | 账簿 | 智慧体（D1） |
|--|------|--------------|
| 业务 Bearer | Logto AT | 本库 Nest JWT |
| Redis 会话白名单 | 无 | 有 |
| 退出作废未到期 JWT | 否（仅清本地 + SSO） | 是（删 Redis） |
| Token 自动 refresh | 前端 `refresh_token` 续 Logto AT | 本库 `POST /auth/refresh` |

---

## 7. 环境变量

| 变量 | 侧 | 说明 |
|------|-----|------|
| `REACT_APP_LOGTO_ENDPOINT` | Web | IdP；本地须 `http://localhost:3001`（勿用 `127.0.0.1`，WebAuthn 不接受 IP） |
| `REACT_APP_LOGTO_APP_ID` | Web | client_id |
| `REACT_APP_LOGTO_REDIRECT_URI` | Web | 默认 `{origin}/` |
| `REACT_APP_LOGTO_API_RESOURCE` | Web | 默认 `https://api.money.local` |
| `REACT_APP_LOGTO_POST_LOGOUT_URI` | Web | 生产须与 Console 一致：`https://money.makkapakka.cn` |
| `REACT_APP_API_BASE_URL` | Web | sync API |
| `LOGTO_ENDPOINT` / `LOGTO_ISSUER` / `LOGTO_AUDIENCE` / `LOGTO_JWKS_URL` | server | 验签 |

### Logto Console 清单

- Redirect URI、Post sign-out redirect URI 与 env 一致（含 HashRouter 场景）
- API Resource `https://api.money.local` 已分配
- Account Center 已开启（Passkey）

---

## 8. 修订历史

| 日期 | 版本 | 说明 |
|------|------|------|
| 2026-12-18 | v1.0 | 初版：Logto 直持 AT、联邦退出目标、与智慧体 D1 差异 |
