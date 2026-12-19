import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initDb } from "lib/db";
import { applyThemeKey } from "lib/themeTokens";
import { completeLogtoLoginFromUrl, hasPendingOAuthCallback } from "lib/sync";
import "./styles/globals.css";

async function bootstrap() {
  // WebAuthn / OIDC issuer 要求主机名为 localhost，禁止停在 127.0.0.1
  if (window.location.hostname === "127.0.0.1") {
    window.location.replace(
      window.location.href.replace("://127.0.0.1", "://localhost"),
    );
    return;
  }

  if (hasPendingOAuthCallback()) {
    try {
      await completeLogtoLoginFromUrl();
      window.location.hash = "#/mine";
    } catch (error) {
      // keep going offline; surface later on Mine
      console.error(error);
      window.location.hash = "#/mine";
    }
  }

  const data = await initDb();
  const ledger =
    data.ledgers.find((l) => l.id === data.meta.currentLedgerId) ||
    data.ledgers[0];
  applyThemeKey(ledger.themeKey);

  // 宽屏二维码引导暂时关闭
  // if (document.body.clientWidth >= 500) { ... }

  const rootEl = document.getElementById("root");
  if (!rootEl) return;
  const root = createRoot(rootEl);
  root.render(<App />);
}

void bootstrap();
