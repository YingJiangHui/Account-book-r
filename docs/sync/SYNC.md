# 云同步（账簿）

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 状态 | 本地优先；登录后增量 push/pull；凭证立即上传、按需下载 |
| 最后更新 | 2026-12-30 |
| 适用范围 | CRA 前端 `src/lib/sync/*`、`src/lib/vouchers.ts`、`src/hooks/useAppStore.tsx`；Go API `internal/syncer`、`internal/voucher` |
| 关联代码 | `src/lib/sync/runSync.ts`、`src/lib/sync/localState.ts`、`src/lib/sync/buildPayload.ts`、`src/lib/sync/applyPull.ts`、`internal/httpapi/server.go` |
| 关联文档 | [AUTH.md](../auth/AUTH.md) |

**维护说明：** 同步协议、墓碑、增量游标或凭证上传/下载变更时同步更新本文。

---

## 1. 概述

记账数据以本机 IndexedDB 为准，未登录也能记一笔。登录后可与个人云端同步，本版不含共享账本。

| 项 | 值 |
|----|-----|
| 业务 Bearer | Logto access token，见 [AUTH.md](../auth/AUTH.md) |
| 记录同步 | `POST /api/sync/push`、`GET /api/sync/pull` |
| 冲突 | 服务端按字段 LWW；同一 `id` 以较新 `updatedAt` 为准 |
| 删除 | 软删除：push 带 `deletedAt`，pull 带回墓碑行 |
| 凭证文件 | 浏览器不直连 OSS/MinIO，上传下载都走 API |
| 分片 | 本轮未做。增量结果仍过大时再加 `limit`/`cursor` 或分批 push |

---

## 2. 本地同步状态

IndexedDB `kv` 中的 `syncState`：

| 字段 | 含义 |
|------|------|
| `hasPushedOnce` | 本机是否已成功 push 过。为 `false` 时下一次 push 全量 |
| `lastPulledAt` | 上次成功 pull 的服务端 `serverTime`，下次作为 `since` |
| `dirty` | 新增/修改过、尚未成功 push 的实体 id |
| `tombstones` | 本地已删、尚未被服务端确认的 `{ collection, id, deletedAt }` |
| `uploadedVoucherIds` | 已上传或已从云端确认存在的凭证 id |

导入备份会把 `syncState` 重置，下一次同步重新全量 push。

---

## 3. 增量 push / pull

### 首次与之后

- 本机从未成功同步：push 本地全部账本、明细、主标签、子标签、收入标签。
- 之后只 push 脏实体和墓碑，未改记录不会被重新打上当前时间。
- Pull：有 `lastPulledAt` 时带 `since`；没有游标时全量 pull。成功后把响应里的 `serverTime` 写入 `lastPulledAt`。
- 服务端 `since` 过滤保持不变：返回 `updated_at` 或 `deleted_at` 新于该时刻的行。本轮没有分页参数。

### 删除墓碑

删除明细、账本、主标签、子标签时先从本地数组去掉，再写入墓碑。删账本时同时记下该账本下的明细。

增量 push 把墓碑写成 `{ id, deletedAt, updatedAt }`。同步成功且 pull 合并后，清掉 pull 里已确认 `deletedAt` 的墓碑。

修复前已经删掉、服务端还在的记录没有本地墓碑，需要再删一次并同步，否则 pull 会把它们合回来。

### 合并

`applyPullToAppData` 按本次 pull 的变更集合合并：活记录覆盖本地同 id；带 `deletedAt` 的行从本地集合移除。pull 不下载凭证图片。

---

## 4. 何时同步

| 时机 | 行为 |
|------|------|
| 进入应用、登录完成、页面回到前台 | 已登录则自动同步：若有未推送脏数据或墓碑，先增量 push，再增量 pull |
| 「我的」→ 立即同步 | 补传未上传凭证 → 增量（或首次全量）push → 增量 pull |
| 未登录 | 不访问同步 API |

自动同步在有本地变更时会先 push，避免删除尚未上云就被 pull 合回来。页面回到前台走同一条自动路径。

同步成功后发出 `ab:data-synced`，界面从 IndexedDB 重新加载。

---

## 5. 凭证

图片 Blob 存在 IndexedDB `vouchers`。记录同步只传 `voucherIds`，不批量拉齐全部图片。

1. **当前端新增且已登录**：压缩并写入本地后立刻 `POST /api/vouchers/upload`（`presign=false`，带 `file`）。失败向外抛出，本地 Blob 保留，下次立即同步再补传。未登录只存本地。
2. **其他端**：pull 合并明细和 `voucherIds`。列表可显示凭证入口；缩略图或预览发现本地没有 Blob 时，`GET /api/vouchers/{id}` 下载并 `putVoucher`。已缓存的不再下载。
3. **已有凭证不覆盖**：同一用户、同一 `voucher_id` 且对象仍在时，服务端直接返回已有元数据，不再 `PutObject`。前端已标记上传过的 id 跳过上传。

上传/下载都校验登录用户归属。找不到或无权访问返回 404。

---

## 6. 相关 API

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/sync/push` | 推送账本/明细/标签；删除带 `deletedAt` |
| GET | `/api/sync/pull?since=` | 无 `since` 全量；有则只返回之后变更 |
| POST | `/api/vouchers/upload` | multipart：`voucher_id`、`file`、`presign=false` |
| GET | `/api/vouchers/{id}` | 按当前用户读出凭证图片 |

---

## 7. 修订历史

| 日期 | 版本 | 说明 |
|------|------|------|
| 2026-12-30 | v1.0 | 初版：墓碑删除、脏数据增量、`since` pull、自动 pull、凭证立即上传与按需下载 |
