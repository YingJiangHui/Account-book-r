import JSZip from "jszip";
import {
  clearVouchers,
  collectVoucherIds,
  getVoucher,
  pruneOrphanVouchers,
  putVoucher,
  replaceAllData,
  snapshotExport,
  validateImport,
} from "lib/db";
import { AppData } from "lib/types";
import { createEmptySyncState, saveSyncState } from "lib/sync/localState";

export type BackupPayload = {
  data: AppData;
  vouchers: Map<string, Blob>;
};

export async function buildBackupZipBlob(): Promise<Blob> {
  const data = snapshotExport();
  const zip = new JSZip();
  zip.file("data.json", JSON.stringify(data, null, 2));
  const folder = zip.folder("vouchers");
  const ids = collectVoucherIds(data);
  for (const id of ids) {
    const blob = await getVoucher(id);
    if (!blob || !folder) continue;
    folder.file(`${id}.jpg`, blob);
  }
  return zip.generateAsync({ type: "blob" });
}

export async function parseBackupFile(file: File): Promise<BackupPayload> {
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".json") || file.type === "application/json") {
    const text = await file.text();
    const raw = JSON.parse(text);
    return { data: validateImport(raw), vouchers: new Map() };
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const dataEntry =
    zip.file("data.json") || zip.file(/data\.json$/i)[0] || null;
  if (!dataEntry) {
    throw new Error("压缩包缺少 data.json");
  }
  const raw = JSON.parse(await dataEntry.async("string"));
  const data = validateImport(raw);
  const vouchers = new Map<string, Blob>();
  const files = Object.keys(zip.files).filter(
    (path) =>
      !zip.files[path].dir &&
      /^vouchers\//i.test(path) &&
      /\.(jpe?g|png|webp|gif)$/i.test(path),
  );
  for (const path of files) {
    const base = path.split("/").pop() || "";
    const id = base.replace(/\.(jpe?g|png|webp|gif)$/i, "");
    if (!id) continue;
    const blob = await zip.files[path].async("blob");
    vouchers.set(id, new Blob([blob], { type: blob.type || "image/jpeg" }));
  }
  return { data, vouchers };
}

export async function applyBackup(payload: BackupPayload): Promise<AppData> {
  await clearVouchers();
  for (const [id, blob] of Array.from(payload.vouchers.entries())) {
    await putVoucher(id, blob);
  }
  await replaceAllData(payload.data);
  await pruneOrphanVouchers(collectVoucherIds(payload.data));
  await saveSyncState(createEmptySyncState());
  return payload.data;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
