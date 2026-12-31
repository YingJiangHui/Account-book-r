import { getVoucher, putVoucher } from "lib/db";
import { downloadVoucher, requestVoucherUpload } from "lib/sync/api";
import { isLoggedIn } from "lib/sync/auth";
import { getSyncState, markVoucherUploaded } from "lib/sync/localState";

export async function uploadVoucherIfLoggedIn(
  id: string,
  blob: Blob,
): Promise<void> {
  if (!id || !isLoggedIn()) return;
  const uploaded = new Set(getSyncState().uploadedVoucherIds);
  if (uploaded.has(id)) return;
  await requestVoucherUpload({
    voucherId: id,
    file: blob,
    contentType: blob.type || "image/jpeg",
  });
  await markVoucherUploaded(id);
}

export async function ensureVoucherBlob(id: string): Promise<Blob | undefined> {
  const local = await getVoucher(id);
  if (local) return local;
  if (!isLoggedIn()) return undefined;
  const remote = await downloadVoucher(id);
  if (!remote) return undefined;
  await putVoucher(id, remote);
  await markVoucherUploaded(id);
  return remote;
}

export async function uploadPendingLocalVouchers(ids: string[]): Promise<void> {
  for (const id of ids) {
    const blob = await getVoucher(id);
    if (!blob) continue;
    await uploadVoucherIfLoggedIn(id, blob);
  }
}
