import type { AppData } from "lib/types";
import type { SyncPushBody } from "./api";
import type {
  SyncCollection,
  SyncLocalState,
  SyncTombstone,
} from "./localState";

function tombstonesOf(
  tombstones: SyncTombstone[],
  collection: SyncCollection,
): Array<{ id: string; deletedAt: string; updatedAt: string }> {
  return tombstones
    .filter((item) => item.collection === collection)
    .map((item) => ({
      id: item.id,
      deletedAt: item.deletedAt,
      updatedAt: item.deletedAt,
    }));
}

function pickByIds<T extends { id: string }>(
  items: T[],
  ids: string[],
  full: boolean,
): T[] {
  if (full) return items;
  const want = new Set(ids);
  return items.filter((item) => want.has(item.id));
}

/** Build sync push body from local AppData (camelCase for API). */
export function buildSyncPushFromAppData(
  data: AppData,
  state?: SyncLocalState,
): SyncPushBody {
  const now = new Date().toISOString();
  const full = !state || !state.hasPushedOnce;
  const dirty = state?.dirty;
  const tombstones = state?.tombstones || [];

  return {
    ledgers: [
      ...pickByIds(data.ledgers, dirty?.ledgers || [], full).map((l) => ({
        id: l.id,
        name: l.name,
        themeKey: l.themeKey,
        archived: l.archived,
        updatedAt: now,
      })),
      ...tombstonesOf(tombstones, "ledgers"),
    ],
    records: [
      ...pickByIds(
        data.records.map((r) => ({ ...r, id: String(r.id) })),
        dirty?.records || [],
        full,
      ).map((r) => ({
        id: String(r.id),
        category: r.category,
        base: r.base || null,
        exploreId: r.exploreId || null,
        overlayExploreId: r.overlayExploreId || null,
        incomeTagId: r.incomeTagId || null,
        amount: String(r.amount),
        note: r.note || null,
        createAt: r.createAt,
        ledgerId: r.ledgerId,
        voucherIds: r.voucherIds || [],
        updatedAt: now,
      })),
      ...tombstonesOf(tombstones, "records"),
    ],
    mainTags: [
      ...pickByIds(data.mainTags, dirty?.mainTags || [], full).map((t) => ({
        id: t.id,
        name: t.name,
        updatedAt: now,
      })),
      ...tombstonesOf(tombstones, "mainTags"),
    ],
    exploreTags: [
      ...pickByIds(data.exploreTags, dirty?.exploreTags || [], full).map(
        (t) => ({
          id: t.id,
          text: t.text,
          parent: t.parent,
          updatedAt: now,
        }),
      ),
      ...tombstonesOf(tombstones, "exploreTags"),
    ],
    incomeTags: [
      ...pickByIds(data.incomeTags, dirty?.incomeTags || [], full).map((t) => ({
        id: t.id,
        text: t.text,
        updatedAt: now,
      })),
      ...tombstonesOf(tombstones, "incomeTags"),
    ],
  };
}
