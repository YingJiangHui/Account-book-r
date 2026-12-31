/**
 * 生产构建冒烟：SW 注册 → 本地账目离线可见 → 返回时滚动恢复。
 * 用法：node scripts/verify-pwa-offline.mjs [baseUrl]
 */
import { chromium } from "playwright";

const baseUrl = (process.argv[2] || "http://localhost:4173").replace(/\/$/, "");

async function waitForController(page, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) {
        return { ok: false, reason: "no sw api" };
      }
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        ok: Boolean(navigator.serviceWorker.controller),
        controller: navigator.serviceWorker.controller?.scriptURL || null,
        active: reg?.active?.state || null,
        waiting: reg?.waiting?.state || null,
      };
    });
    if (state.ok) return state;
    if (state.active === "activated" && !state.controller) {
      await page.reload({ waitUntil: "networkidle" });
      continue;
    }
    if (state.waiting) {
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
      });
      await page.waitForTimeout(400);
      await page.reload({ waitUntil: "networkidle" });
      continue;
    }
    await page.waitForTimeout(400);
  }
  throw new Error("等待 Service Worker controller 超时");
}

async function seedRecords(page) {
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("account-book", 2);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const data = await new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readonly");
      const g = tx.objectStore("kv").get("appData");
      g.onsuccess = () => resolve(g.result);
      g.onerror = () => reject(g.error);
    });
    const ledgerId = data.meta.currentLedgerId || "main";
    const extras = [];
    for (let i = 0; i < 40; i += 1) {
      const day = String(31 - (i % 28)).padStart(2, "0");
      extras.push({
        id: `verify-${i}`,
        category: "-",
        base: "食",
        exploreId: "",
        overlayExploreId: "",
        incomeTagId: "",
        amount: 10 + i,
        note: i === 0 ? "PWA离线校验" : `校验条目${i}`,
        createAt: `2026-12-${day}T08:00:00`,
        ledgerId,
        voucherIds: [],
      });
    }
    data.records = extras;
    data.meta = { ...data.meta, recordMaxId: extras.length };
    await new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      const p = tx.objectStore("kv").put(data, "appData");
      p.onsuccess = () => resolve();
      p.onerror = () => reject(p.error);
    });
  });
  await page.evaluate(() => location.reload());
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "/usr/local/bin/google-chrome",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (["log", "error", "warning"].includes(msg.type())) {
      console.error(`[console.${msg.type()}] ${msg.text()}`);
    }
  });

  await page.goto(`${baseUrl}/#/detail`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const swState = await waitForController(page);
  console.error("SW controlled:", swState.controller);

  await seedRecords(page);
  let text = await page.locator("body").innerText();
  if (!text.includes("PWA离线校验")) {
    throw new Error(`在线态未见校验账目: ${text.slice(0, 200)}`);
  }

  await context.setOffline(true);
  await page.evaluate(() => location.reload());
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1500);
  text = await page.locator("body").innerText();
  if (text.includes("无法访问") || text.includes("No internet")) {
    throw new Error("离线重载失败");
  }
  if (!text.includes("PWA离线校验")) {
    throw new Error(`离线未见校验账目: ${text.slice(0, 300)}`);
  }

  await context.setOffline(false);
  await page.goto(`${baseUrl}/#/detail`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);

  const before = await page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return 0;
    main.scrollTop = 520;
    return main.scrollTop;
  });
  if (!(before > 100)) {
    throw new Error(`明细页内容不够高，无法测滚动: ${before}`);
  }

  await page.locator('a[href="#/statistics"]').locator("visible=true").click();
  await page.waitForTimeout(500);
  await page.locator('a[href="#/detail"]').locator("visible=true").click();
  await page.waitForTimeout(500);

  const after = await page.evaluate(() => {
    // keep-alive：明细 Tab 的 main 仍在 DOM（可能曾 display:none）
    const mains = Array.from(document.querySelectorAll("main"));
    const detailMain =
      mains.find((el) => (el.textContent || "").includes("PWA离线校验")) ||
      mains[0];
    return detailMain?.scrollTop ?? -1;
  });
  if (Math.abs(after - before) > 80) {
    throw new Error(`滚动未恢复: before=${before} after=${after}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        controller: swState.controller,
        offlineShowsNote: true,
        scrollBefore: before,
        scrollAfter: after,
      },
      null,
      2,
    ),
  );
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
