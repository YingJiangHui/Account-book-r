import type { AppData } from "lib/types";
import type { SyncPushBody } from "./api";

/** Build sync push body from local AppData (camelCase for API). */
export function buildSyncPushFromAppData(data: AppData): SyncPushBody {
  const now = new Date().toISOString();
  return {
    ledgers: data.ledgers.map((l) => ({
      id: l.id,
      name: l.name,
      themeKey: l.themeKey,
      archived: l.archived,
      updatedAt: now,
    })),
    records: data.records.map((r) => ({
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
    mainTags: data.mainTags.map((t) => ({
      id: t.id,
      name: t.name,
      updatedAt: now,
    })),
    exploreTags: data.exploreTags.map((t) => ({
      id: t.id,
      text: t.text,
      parent: t.parent,
      updatedAt: now,
    })),
    incomeTags: data.incomeTags.map((t) => ({
      id: t.id,
      text: t.text,
      updatedAt: now,
    })),
  };
}
