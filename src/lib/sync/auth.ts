import { getLogtoConfig, isLogtoConfigured } from "./config";

const TOKEN_KEY = "ab.sync.accessToken";
const REFRESH_KEY = "ab.sync.refreshToken";
const EXPIRES_KEY = "ab.sync.expiresAt";
const ID_TOKEN_KEY = "ab.sync.idToken";
const PKCE_VERIFIER_KEY = "ab.sync.pkceVerifier";
const STATE_KEY = "ab.sync.oauthState";

export type StoredTokens = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  idToken?: string;
};

function randomString(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let str = "";
  bytes.forEach((b) => {
    str += String.fromCharCode(b);
  });
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function getAccessToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

function looksLikeJwt(token: string): boolean {
  return token.split(".").length >= 3;
}

const TOKEN_SKEW_MS = 30_000;
let refreshInflight: Promise<string | null> | null = null;

function accessTokenFresh(): boolean {
  const token = getAccessToken();
  if (!token || !looksLikeJwt(token)) return false;
  const expiresAt = Number(window.localStorage.getItem(EXPIRES_KEY) || "0");
  if (expiresAt && Date.now() > expiresAt - TOKEN_SKEW_MS) return false;
  return true;
}

export function isLoggedIn(): boolean {
  if (accessTokenFresh()) return true;
  return Boolean(window.localStorage.getItem(REFRESH_KEY));
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = window.localStorage.getItem(REFRESH_KEY);
  if (!refreshToken || !isLogtoConfigured()) return null;
  const cfg = getLogtoConfig();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: cfg.appId,
    refresh_token: refreshToken,
    resource: cfg.apiAudience,
  });
  const res = await fetch(`${cfg.endpoint}/oidc/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    clearTokens();
    return null;
  }
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
  };
  if (!json.access_token || json.access_token.split(".").length < 3) {
    clearTokens();
    return null;
  }
  saveTokens({
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    idToken: json.id_token,
    expiresAt: json.expires_in
      ? Date.now() + json.expires_in * 1000
      : undefined,
  });
  return json.access_token;
}

/** 临近过期时用 refresh_token 续期；失败则清会话。 */
export async function ensureAccessToken(): Promise<string | null> {
  if (accessTokenFresh()) return getAccessToken();
  if (!window.localStorage.getItem(REFRESH_KEY)) return null;
  if (!refreshInflight) {
    refreshInflight = refreshAccessToken().finally(() => {
      refreshInflight = null;
    });
  }
  return refreshInflight;
}

export function saveTokens(tokens: StoredTokens): void {
  window.localStorage.setItem(TOKEN_KEY, tokens.accessToken);
  if (tokens.refreshToken) {
    window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  }
  if (tokens.expiresAt) {
    window.localStorage.setItem(EXPIRES_KEY, String(tokens.expiresAt));
  }
  if (tokens.idToken) {
    window.localStorage.setItem(ID_TOKEN_KEY, tokens.idToken);
  }
}

export function clearTokens(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(EXPIRES_KEY);
  window.localStorage.removeItem(ID_TOKEN_KEY);
  window.localStorage.removeItem(PKCE_VERIFIER_KEY);
  window.localStorage.removeItem(STATE_KEY);
}

/** Start Logto OIDC authorization code + PKCE redirect. */
export async function beginLogtoLogin(): Promise<void> {
  if (!isLogtoConfigured()) {
    throw new Error("未配置 REACT_APP_LOGTO_ENDPOINT / REACT_APP_LOGTO_APP_ID");
  }
  const cfg = getLogtoConfig();
  const verifier = randomString(32);
  const challenge = await sha256Base64Url(verifier);
  const state = randomString(16);
  window.localStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  window.localStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    client_id: cfg.appId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: "openid profile email offline_access",
    resource: cfg.apiAudience,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
  });
  window.location.assign(`${cfg.endpoint}/oidc/auth?${params.toString()}`);
}

/** Read OAuth params from query (?code=) or hash (#/...?code=). */
export function readOAuthParams(href: string = window.location.href): {
  code: string | null;
  state: string | null;
  error: string | null;
  errorDescription: string | null;
} {
  const url = new URL(href);
  let code = url.searchParams.get("code");
  let state = url.searchParams.get("state");
  let error = url.searchParams.get("error");
  let errorDescription = url.searchParams.get("error_description");

  if (!code && !error && url.hash.includes("?")) {
    const hashQuery = url.hash.slice(url.hash.indexOf("?") + 1);
    const hp = new URLSearchParams(hashQuery);
    code = hp.get("code");
    state = hp.get("state");
    error = hp.get("error");
    errorDescription = hp.get("error_description");
  }
  return { code, state, error, errorDescription };
}

export function hasPendingOAuthCallback(
  href: string = window.location.href,
): boolean {
  const { code, error } = readOAuthParams(href);
  return Boolean(code || error);
}

/**
 * Exchange authorization code for tokens.
 * Works with HashRouter when IdP returns `/?code=...#/...`.
 */
export async function completeLogtoLoginFromUrl(
  href: string = window.location.href,
): Promise<StoredTokens> {
  const cfg = getLogtoConfig();
  const { code, state, error, errorDescription } = readOAuthParams(href);
  if (error) {
    throw new Error(errorDescription || error);
  }
  const expected = window.localStorage.getItem(STATE_KEY);
  const verifier = window.localStorage.getItem(PKCE_VERIFIER_KEY);
  if (!code || !verifier) {
    throw new Error("缺少授权 code 或 PKCE verifier");
  }
  if (expected && state !== expected) {
    throw new Error("OAuth state 不匹配");
  }

  // 必须带 resource，否则 Logto 可能下发不透明 AT（非 JWT），同步 API 会 401
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: cfg.appId,
    redirect_uri: cfg.redirectUri,
    code_verifier: verifier,
    code,
    resource: cfg.apiAudience,
  });

  const res = await fetch(`${cfg.endpoint}/oidc/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`换取 token 失败: ${res.status} ${text}`);
  }
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
  };
  if (!json.access_token || json.access_token.split(".").length < 3) {
    throw new Error(
      "换取到的 access_token 不是 JWT，请确认登录请求与换 token 均带上 resource",
    );
  }
  const tokens: StoredTokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    idToken: json.id_token,
    expiresAt: json.expires_in
      ? Date.now() + json.expires_in * 1000
      : undefined,
  };
  saveTokens(tokens);
  window.localStorage.removeItem(PKCE_VERIFIER_KEY);
  window.localStorage.removeItem(STATE_KEY);

  // Clear ?code= from address bar without full reload
  if (window.history.replaceState) {
    const clean = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, document.title, clean);
  }
  return tokens;
}

export function logoutLocal(): void {
  clearTokens();
}

/** 联邦退出：清本地后跳转 Logto end_session */
export function logout(): void {
  const idToken = window.localStorage.getItem(ID_TOKEN_KEY);
  clearTokens();
  if (!isLogtoConfigured()) {
    return;
  }
  const cfg = getLogtoConfig();
  const postLogout =
    process.env.REACT_APP_LOGTO_POST_LOGOUT_URI || `${window.location.origin}/`;
  const params = new URLSearchParams({
    client_id: cfg.appId,
    post_logout_redirect_uri: postLogout,
  });
  if (idToken) {
    params.set("id_token_hint", idToken);
  }
  window.location.assign(
    `${cfg.endpoint}/oidc/session/end?${params.toString()}`,
  );
}

export function logtoPasskeyAddUrl(): string {
  const cfg = getLogtoConfig();
  const url = new URL(`${cfg.endpoint}/account/passkey/add`);
  url.searchParams.set("redirect", `${window.location.origin}/`);
  return url.toString();
}

export function logtoPasskeyManageUrl(): string {
  const cfg = getLogtoConfig();
  const url = new URL(`${cfg.endpoint}/account/passkey/manage`);
  url.searchParams.set("redirect", `${window.location.origin}/`);
  return url.toString();
}
