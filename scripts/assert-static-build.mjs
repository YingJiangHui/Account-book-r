import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "build");
const required = [
  "REACT_APP_API_BASE_URL",
  "REACT_APP_LOGTO_ENDPOINT",
  "REACT_APP_LOGTO_APP_ID",
  "REACT_APP_LOGTO_API_RESOURCE",
  "REACT_APP_LOGTO_REDIRECT_URI",
  "REACT_APP_LOGTO_POST_LOGOUT_URI",
];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path, files);
    } else {
      files.push(path);
    }
  }
  return files;
}

for (const key of required) {
  if (!process.env[key]?.trim()) {
    fail(`缺少构建变量 ${key}`);
  }
}

const files = walk(outDir);
if (!files.some((file) => file.endsWith("index.html"))) {
  fail("静态产物缺少 build/index.html");
}

if (!files.some((file) => file.endsWith("service-worker.js"))) {
  fail("静态产物缺少 build/service-worker.js（PWA）");
}

if (!files.some((file) => /manifest\.json$/.test(file))) {
  fail("静态产物缺少 build/manifest.json（PWA）");
}

const mainBundle = files
  .filter(
    (file) =>
      /main\.[^/]+\.js$/.test(file) || /main\.[^/]+\.chunk\.js$/.test(file),
  )
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");
if (
  !/service-worker\.js|serviceWorker\.register|registerValidSW/.test(mainBundle)
) {
  fail("主包未包含 Service Worker 注册逻辑");
}

const haystack = files
  .filter((file) => /\.(html|js|txt|json)$/.test(file))
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");

for (const key of required) {
  const value = process.env[key].trim().replace(/\/$/, "");
  if (
    !haystack.includes(process.env[key].trim()) &&
    !haystack.includes(value)
  ) {
    fail(`静态产物未写入 ${key}=${process.env[key].trim()}`);
  }
}

const logtoEndpoint = process.env.REACT_APP_LOGTO_ENDPOINT.trim();
if (
  !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(logtoEndpoint) &&
  haystack.includes("http://localhost:3001")
) {
  fail("静态产物仍包含 http://localhost:3001，Logto 地址未在构建期注入");
}

const apiBase = process.env.REACT_APP_API_BASE_URL.trim();
if (
  !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(apiBase) &&
  (haystack.includes("http://localhost:8000") ||
    haystack.includes("http://localhost:8013"))
) {
  fail("静态产物仍包含本地 API 地址，REACT_APP_API_BASE_URL 未在构建期注入");
}

console.log("static build assertion passed");
