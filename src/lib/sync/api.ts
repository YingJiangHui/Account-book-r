import { getAccessToken, isLoggedIn } from "./auth";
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

async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  if (!isLoggedIn()) {
    throw new Error("未登录，跳过云同步");
  }
  const token = getAccessToken();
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

/** POST /api/vouchers/upload (presign) — stub. */
export async function requestVoucherUpload(opts?: {
  voucherId?: string;
  contentType?: string;
  presign?: boolean;
}): Promise<unknown> {
  if (!isLoggedIn()) return null;
  const { apiBaseUrl } = getLogtoConfig();
  const token = getAccessToken();
  const form = new FormData();
  form.set("presign", String(opts?.presign ?? true));
  form.set("content_type", opts?.contentType || "image/jpeg");
  if (opts?.voucherId) form.set("voucher_id", opts.voucherId);
  const res = await fetch(`${apiBaseUrl}/api/vouchers/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`voucher upload ${res.status}`);
  }
  return res.json();
}
