import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initDb } from "lib/db";
import { applyThemeKey } from "lib/themeTokens";
import {
  completeLogtoLoginFromUrl,
  hasPendingOAuthCallback,
  initSyncState,
} from "lib/sync";
import * as serviceWorker from "./serviceWorker";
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
  await initSyncState();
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

  // 生产构建由 workbox GenerateSW 产出 service-worker.js；注册后缓存 app shell，
  // 配合 IndexedDB 本地账目，首次加载后即可离线打开与记账。
  serviceWorker.register({
    onSuccess: () => {
      console.log("账簿已缓存，断网后仍可打开本地账目。");
    },
    onUpdate: () => {
      console.log("发现新版本，关闭全部标签页后将自动更新。");
    },
  });
}

void bootstrap();
