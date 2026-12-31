import { collectVoucherIds, getData, saveData } from "lib/db";
import { uploadPendingLocalVouchers } from "lib/vouchers";
import { applyPullToAppData } from "./applyPull";
import { syncPull, syncPush } from "./api";
import { isLoggedIn } from "./auth";
import { buildSyncPushFromAppData } from "./buildPayload";
import {
  emitDataSynced,
  getSyncState,
  saveSyncState,
  SyncCollection,
  SyncPullDeleted,
} from "./localState";
import type { SyncPullResponse } from "./api";
import { newUlid } from "lib/ulid";

let syncing: Promise<void> | null = null;

function confirmedDeletedIds(
  pull: SyncPullResponse,
  collection: SyncCollection,
): Set<string> {
  const rows = ((pull as Record<string, SyncPullDeleted[] | undefined>)[
    collection
  ] || []) as SyncPullDeleted[];
  return new Set(
    rows
      .filter((item) => item && item.deletedAt)
      .map((item) => String(item.id)),
  );
}

async function pushLocalChanges(): Promise<void> {
  const data = getData();
  await uploadPendingLocalVouchers(collectVoucherIds(data));
  await syncPush(buildSyncPushFromAppData(data, getSyncState()), newUlid());
  await saveSyncState({
    ...getSyncState(),
    hasPushedOnce: true,
    dirty: {
      records: [],
      ledgers: [],
      mainTags: [],
      exploreTags: [],
      incomeTags: [],
      vouchers: [],
    },
  });
}

async function pullAndMerge(): Promise<void> {
  const since = getSyncState().lastPulledAt || undefined;
  const pulled = await syncPull(since);
  if (!pulled) return;
  const merged = applyPullToAppData(getData(), pulled);
  await saveData(merged);

  const state = getSyncState();
  const remain = state.tombstones.filter((item) => {
    const deleted = confirmedDeletedIds(pulled, item.collection);
    return !deleted.has(item.id);
  });
  const remoteVoucherIds = (pulled.vouchers || [])
    .filter((item) => item && item.id && !item.deletedAt)
    .map((item) => String(item.id));
  await saveSyncState({
    ...state,
    lastPulledAt: pulled.serverTime || new Date().toISOString(),
    tombstones: remain,
    uploadedVoucherIds: Array.from(
      new Set([...state.uploadedVoucherIds, ...remoteVoucherIds]),
    ),
  });
  emitDataSynced();
}

async function withSyncLock(task: () => Promise<void>): Promise<void> {
  if (syncing) {
    await syncing;
  }
  const run = task().finally(() => {
    if (syncing === run) syncing = null;
  });
  syncing = run;
  await run;
}

/** 立即同步：补传凭证 → 增量/首次全量 push → 增量 pull。 */
export async function runFullSync(): Promise<void> {
  if (!isLoggedIn()) {
    throw new Error("请先登录后再同步");
  }
  await withSyncLock(async () => {
    await pushLocalChanges();
    await pullAndMerge();
  });
}

/** 自动 pull：有本地未推送变更时先增量 push，再增量 pull。 */
export async function runAutoPull(): Promise<void> {
  if (!isLoggedIn()) return;
  await withSyncLock(async () => {
    const state = getSyncState();
    const hasLocalChanges =
      !state.hasPushedOnce ||
      state.tombstones.length > 0 ||
      Object.values(state.dirty).some((ids) => ids.length > 0);
    if (hasLocalChanges) {
      await pushLocalChanges();
    }
    await pullAndMerge();
  });
}
