import { ensureAccessToken, isLoggedIn } from "./auth";
import { getLogtoConfig } from "./config";

export type SyncPushBody = {
  ledgers?: unknown[];
  records?: unknown[];
  mainTags?: unknown[];
  exploreTags?: unknown[];
  incomeTags?: unknown[];
  vouchers?: unknown[];
};

/** One entity row from GET /api/sync/pull (camelCase). */
export type SyncPullEntity = {
  id: string;
  updatedAt?: string;
  deletedAt?: string | null;
  fieldClocks?: Record<string, string>;
  [key: string]: unknown;
};

export type SyncPullResponse = {
  since?: string | null;
  serverTime?: string;
  ledgers?: SyncPullEntity[];
  records?: SyncPullEntity[];
  mainTags?: SyncPullEntity[];
  exploreTags?: SyncPullEntity[];
  incomeTags?: SyncPullEntity[];
  vouchers?: SyncPullEntity[];
};

async function requireAccessToken(): Promise<string> {
  const token = await ensureAccessToken();
  if (!token) {
    throw new Error("未登录，跳过云同步");
  }
  return token;
}

async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await requireAccessToken();
  const { apiBaseUrl } = getLogtoConfig();
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${path} ${res.status}: ${text}`);
  }
  return res;
}

/** GET /api/me — stub for session check. */
export async function fetchMe(): Promise<unknown> {
  const res = await apiFetch("/api/me");
  return res.json();
}

/**
 * POST /api/sync/push — stub: only runs when logged in.
 * Callers should build LWW payloads from local IndexedDB later.
 */
export async function syncPush(
  body: SyncPushBody,
  idempotencyKey?: string,
): Promise<unknown> {
  if (!isLoggedIn()) return null;
  const headers: Record<string, string> = {};
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await apiFetch("/api/sync/push", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return res.json();
}

/** GET /api/sync/pull?since= */
export async function syncPull(
  since?: string,
): Promise<SyncPullResponse | null> {
  if (!isLoggedIn()) return null;
  const q = since ? `?since=${encodeURIComponent(since)}` : "";
  const res = await apiFetch(`/api/sync/pull${q}`);
  return (await res.json()) as SyncPullResponse;
}

export type VoucherUploadResult = {
  id: string;
  objectKey: string;
  uploadUrl?: string | null;
  contentType: string;
};

/** POST /api/vouchers/upload — 登录后把本地 Blob 传到服务端对象存储。 */
export async function requestVoucherUpload(opts: {
  voucherId: string;
  file: Blob;
  contentType?: string;
}): Promise<VoucherUploadResult | null> {
  if (!isLoggedIn()) return null;
  const { apiBaseUrl } = getLogtoConfig();
  const token = await requireAccessToken();
  const form = new FormData();
  form.set("presign", "false");
  form.set("content_type", opts.contentType || opts.file.type || "image/jpeg");
  form.set("voucher_id", opts.voucherId);
  form.set("file", opts.file, `${opts.voucherId}.jpg`);
  const res = await fetch(`${apiBaseUrl}/api/vouchers/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`voucher upload ${res.status}: ${text}`);
  }
  return (await res.json()) as VoucherUploadResult;
}

/** GET /api/vouchers/{id} — 按需下载凭证图片。 */
export async function downloadVoucher(voucherId: string): Promise<Blob | null> {
  if (!isLoggedIn()) return null;
  const res = await apiFetch(`/api/vouchers/${encodeURIComponent(voucherId)}`);
  return res.blob();
}

export type LlmExtractMode = "image" | "text";

export type LlmExtractItem = {
  amount: string;
  createAt?: string;
  note?: string;
  shortNote?: string;
  category?: "-" | "+";
  base?: string;
  exploreId?: string;
  overlayExploreId?: string;
  incomeTagId?: string;
  suggestedMainTag?: string;
  confidence?: number | null;
};

export type LlmExtractScene = "receipt" | "orders" | "text";

export type LlmExtractResponse = {
  items: LlmExtractItem[];
  rawSummary?: string;
  scene?: LlmExtractScene;
};

export type LlmTagCatalog = {
  mainTags: Array<{ id: string; name: string }>;
  exploreTags: Array<{ id: string; text: string; parent: string }>;
  incomeTags: Array<{ id: string; text: string }>;
};

/** POST /api/llm/extract — 截图/口语拆条（需登录） */
export async function extractBookkeeping(body: {
  mode: LlmExtractMode;
  text?: string;
  imageBase64?: string;
  imageMime?: string;
  now?: string;
  tags?: LlmTagCatalog;
}): Promise<LlmExtractResponse> {
  const res = await apiFetch("/api/llm/extract", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return (await res.json()) as LlmExtractResponse;
}

export type BatchRecordPayload = {
  clientKey: string;
  id: string;
  category: "-" | "+";
  base?: string;
  exploreId?: string;
  overlayExploreId?: string;
  incomeTagId?: string;
  amount: string;
  note?: string;
  createAt: string;
  ledgerId: string;
  voucherIds?: string[];
};

export type BatchRecordResult = {
  clientKey: string;
  ok: boolean;
  id?: string | null;
  error?: string | null;
};

export type BatchRecordsResponse = {
  results: BatchRecordResult[];
};

/** POST /api/records/batch — 按条建账，返回逐条成败（需登录） */
export async function batchCreateRecords(
  records: BatchRecordPayload[],
): Promise<BatchRecordsResponse> {
  const res = await apiFetch("/api/records/batch", {
    method: "POST",
    body: JSON.stringify({ records }),
  });
  return (await res.json()) as BatchRecordsResponse;
}
