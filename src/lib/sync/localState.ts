import { idbGet, idbSet } from "lib/db";

export const DATA_SYNCED_EVENT = "ab:data-synced";

export type SyncCollection =
  | "records"
  | "ledgers"
  | "mainTags"
  | "exploreTags"
  | "incomeTags"
  | "vouchers";

export type SyncTombstone = {
  collection: SyncCollection;
  id: string;
  deletedAt: string;
};

export type SyncPullDeleted = {
  id: string;
  deletedAt?: string | null;
};

export type SyncLocalState = {
  hasPushedOnce: boolean;
  lastPulledAt: string | null;
  dirty: Record<SyncCollection, string[]>;
  tombstones: SyncTombstone[];
  uploadedVoucherIds: string[];
};

const STATE_KEY = "syncState";

const emptyDirty = (): Record<SyncCollection, string[]> => ({
  records: [],
  ledgers: [],
  mainTags: [],
  exploreTags: [],
  incomeTags: [],
  vouchers: [],
});

export function createEmptySyncState(): SyncLocalState {
  return {
    hasPushedOnce: false,
    lastPulledAt: null,
    dirty: emptyDirty(),
    tombstones: [],
    uploadedVoucherIds: [],
  };
}

let memory: SyncLocalState = createEmptySyncState();
let loaded = false;

function uniqueIds(ids: string[]): string[] {
  return Array.from(new Set(ids.filter(Boolean)));
}

function normalizeState(
  raw: Partial<SyncLocalState> | undefined,
): SyncLocalState {
  const empty = createEmptySyncState();
  if (!raw || typeof raw !== "object") return empty;
  const dirty = emptyDirty();
  (Object.keys(dirty) as SyncCollection[]).forEach((key) => {
    const list =
      raw.dirty && Array.isArray(raw.dirty[key]) ? raw.dirty[key] : [];
    dirty[key] = uniqueIds(list.map((id) => String(id)));
  });
  const tombstones = Array.isArray(raw.tombstones)
    ? raw.tombstones
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.deletedAt === "string" &&
            typeof item.collection === "string",
        )
        .map((item) => ({
          collection: item.collection,
          id: item.id,
          deletedAt: item.deletedAt,
        }))
    : [];
  return {
    hasPushedOnce: Boolean(raw.hasPushedOnce),
    lastPulledAt:
      typeof raw.lastPulledAt === "string" && raw.lastPulledAt
        ? raw.lastPulledAt
        : null,
    dirty,
    tombstones,
    uploadedVoucherIds: uniqueIds(
      Array.isArray(raw.uploadedVoucherIds)
        ? raw.uploadedVoucherIds.map((id) => String(id))
        : [],
    ),
  };
}

async function persist(): Promise<void> {
  await idbSet(STATE_KEY, memory);
}

export async function initSyncState(): Promise<SyncLocalState> {
  const existing = await idbGet<SyncLocalState>(STATE_KEY);
  memory = normalizeState(existing);
  loaded = true;
  await persist();
  return memory;
}

export function getSyncState(): SyncLocalState {
  if (!loaded) {
    throw new Error("Sync state has not been initialized");
  }
  return memory;
}

export async function saveSyncState(
  next: SyncLocalState,
): Promise<SyncLocalState> {
  memory = normalizeState(next);
  loaded = true;
  await persist();
  return memory;
}

export async function markDirty(
  collection: SyncCollection,
  ids: string[],
): Promise<void> {
  const state = getSyncState();
  await saveSyncState({
    ...state,
    dirty: {
      ...state.dirty,
      [collection]: uniqueIds([...state.dirty[collection], ...ids]),
    },
  });
}

export async function markDeleted(
  collection: SyncCollection,
  ids: string[],
): Promise<void> {
  const now = new Date().toISOString();
  const state = getSyncState();
  const nextTombstones = [...state.tombstones];
  ids.forEach((id) => {
    if (!id) return;
    const index = nextTombstones.findIndex(
      (item) => item.collection === collection && item.id === id,
    );
    const tombstone = { collection, id, deletedAt: now };
    if (index >= 0) nextTombstones[index] = tombstone;
    else nextTombstones.push(tombstone);
  });
  await saveSyncState({
    ...state,
    dirty: {
      ...state.dirty,
      [collection]: state.dirty[collection].filter((id) => !ids.includes(id)),
    },
    tombstones: nextTombstones,
  });
}

export async function markVoucherUploaded(id: string): Promise<void> {
  if (!id) return;
  const state = getSyncState();
  await saveSyncState({
    ...state,
    uploadedVoucherIds: uniqueIds([...state.uploadedVoucherIds, id]),
    dirty: {
      ...state.dirty,
      vouchers: state.dirty.vouchers.filter((item) => item !== id),
    },
  });
}

export function emitDataSynced(): void {
  window.dispatchEvent(new Event(DATA_SYNCED_EVENT));
}
