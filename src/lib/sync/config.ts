export type LogtoPublicConfig = {
  endpoint: string;
  appId: string;
  redirectUri: string;
  apiAudience: string;
  apiBaseUrl: string;
};

export function getLogtoConfig(): LogtoPublicConfig {
  const endpoint = (process.env.REACT_APP_LOGTO_ENDPOINT || "").replace(
    /\/$/,
    "",
  );
  const appId = process.env.REACT_APP_LOGTO_APP_ID || "";
  // HashRouter: prefer origin root so IdP can return ?code= before the hash
  const redirectUri =
    process.env.REACT_APP_LOGTO_REDIRECT_URI || `${window.location.origin}/`;
  const apiAudience =
    process.env.REACT_APP_LOGTO_API_RESOURCE || "https://api.money.local";
  const apiBaseUrl = (
    process.env.REACT_APP_API_BASE_URL || "http://localhost:8000"
  ).replace(/\/$/, "");

  return { endpoint, appId, redirectUri, apiAudience, apiBaseUrl };
}

export function isLogtoConfigured(): boolean {
  const cfg = getLogtoConfig();
  return Boolean(cfg.endpoint && cfg.appId);
}
