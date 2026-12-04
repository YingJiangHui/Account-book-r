import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initDb } from "lib/db";
import { applyThemeKey } from "lib/themeTokens";
import "./styles/globals.css";

async function bootstrap() {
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
