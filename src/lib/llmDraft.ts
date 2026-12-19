import { Category, normalizeVoucherIds } from "./types";
import { idbDelete, idbGet, idbSet } from "./db";
import { newUlid } from "./ulid";
import { moneyRound } from "./money";

const DRAFT_KEY = "llmDraft";

export type LlmDraftItem = {
  clientKey: string;
  amount: number;
  createAt: string;
  /** 当前展示/提交的备注 */
  note: string;
  /** 完整解析备注 */
  originalNote?: string;
  /** 简洁品名 */
  shortNote?: string;
  /** 当前是否展示简洁备注 */
  noteSimplified?: boolean;
  category: Category;
  base: string;
  exploreId: string;
  overlayExploreId: string;
  incomeTagId: string;
  voucherIds: string[];
  suggestedMainTag?: string;
  /** 已写入本地 records 后的 id，便于失败重试只推服 */
  localRecordId?: string;
  lastError?: string;
};

export type LlmDraftSource = "image" | "text" | "mixed" | "";

export const DRAFT_HISTORY_LIMIT = 30;

export type LlmDraftHistory = LlmDraftItem[][];

/** 一批识别草稿 */
export type LlmDraft = {
  id: string;
  updatedAt: string;
  source: LlmDraftSource;
  items: LlmDraftItem[];
  /** 撤销栈，只存在本地 IndexedDB */
  past?: LlmDraftHistory;
  /** 重做栈，只存在本地 IndexedDB */
  future?: LlmDraftHistory;
};

type LlmDraftStore = {
  drafts: LlmDraft[];
};

type LegacyLlmDraft = {
  updatedAt?: string;
  source?: LlmDraftSource;
  items?: LlmDraftItem[];
  drafts?: LlmDraft[];
};

export function createDraftClientKey(): string {
  return `draft-${newUlid()}`;
}

export function createDraftBatchId(): string {
  return `batch-${newUlid()}`;
}

export function joinDraftNotes(
  values: Array<string | undefined | null>,
): string {
  const notes = values.map((value) => (value || "").trim()).filter(Boolean);
  return Array.from(new Set(notes)).join("；");
}

export function draftHasShortNote(
  item: Pick<LlmDraftItem, "shortNote">,
): boolean {
  return Boolean((item.shortNote || "").trim());
}

export function batchHasShortNote(
  items: Array<Pick<LlmDraftItem, "shortNote">>,
): boolean {
  return items.some((item) => draftHasShortNote(item));
}

export function isBatchNoteSimplified(
  items: Array<Pick<LlmDraftItem, "shortNote" | "noteSimplified">>,
): boolean {
  const withShort = items.filter((item) => draftHasShortNote(item));
  return withShort.length > 0 && withShort.every((item) => item.noteSimplified);
}

export function applyDraftDisplayedNote(
  prev: LlmDraftItem,
  nextNote: string,
): Pick<
  LlmDraftItem,
  "note" | "originalNote" | "shortNote" | "noteSimplified"
> {
  const originalNote = prev.originalNote || prev.note || "";
  const shortNote = prev.shortNote || "";
  const noteSimplified = Boolean(prev.noteSimplified) && Boolean(shortNote);
  if (noteSimplified) {
    return {
      note: nextNote,
      originalNote,
      shortNote: nextNote,
      noteSimplified: true,
    };
  }
  return {
    note: nextNote,
    originalNote: nextNote,
    shortNote,
    noteSimplified: false,
  };
}

export function toggleBatchNoteSimplified(
  items: LlmDraftItem[],
): LlmDraftItem[] {
  const nextSimplified = !isBatchNoteSimplified(items);
  return items.map((item) => {
    if (!draftHasShortNote(item)) {
      return normalizeDraftItem({ ...item, noteSimplified: false });
    }
    const originalNote = item.originalNote || item.note || "";
    const shortNote = (item.shortNote || "").trim();
    return normalizeDraftItem({
      ...item,
      originalNote,
      shortNote,
      noteSimplified: nextSimplified,
      note: nextSimplified ? shortNote : originalNote,
    });
  });
}

export function normalizeDraftItem(
  raw: Partial<LlmDraftItem> & Pick<LlmDraftItem, "clientKey">,
): LlmDraftItem {
  const note = raw.note || "";
  const originalNote =
    raw.originalNote != null && raw.originalNote !== ""
      ? String(raw.originalNote)
      : note;
  const shortNote = raw.shortNote ? String(raw.shortNote) : "";
  const noteSimplified = Boolean(raw.noteSimplified) && Boolean(shortNote);
  return {
    clientKey: String(raw.clientKey),
    amount: moneyRound(Number(raw.amount) || 0),
    createAt: raw.createAt || "",
    note,
    originalNote,
    shortNote,
    noteSimplified,
    category: raw.category === "+" ? "+" : "-",
    base: raw.base || "",
    exploreId: raw.exploreId || "",
    overlayExploreId: raw.overlayExploreId || "",
    incomeTagId: raw.incomeTagId || "",
    voucherIds: normalizeVoucherIds(raw.voucherIds),
    suggestedMainTag: raw.suggestedMainTag || "",
    localRecordId: raw.localRecordId ? String(raw.localRecordId) : undefined,
    lastError: raw.lastError || undefined,
  };
}

function normalizeDraftSnapshot(raw: unknown): LlmDraftItem[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  return raw.map((item) =>
    normalizeDraftItem({
      ...(item as Partial<LlmDraftItem>),
      clientKey: String((item as LlmDraftItem).clientKey || ""),
    }),
  );
}

export function normalizeDraftHistory(
  raw: unknown,
  side: "past" | "future" = "past",
): LlmDraftHistory {
  if (!Array.isArray(raw)) return [];
  const snaps = raw
    .map((snap) => normalizeDraftSnapshot(snap))
    .filter((snap): snap is LlmDraftItem[] => Boolean(snap));
  if (snaps.length <= DRAFT_HISTORY_LIMIT) return snaps;
  return side === "past"
    ? snaps.slice(snaps.length - DRAFT_HISTORY_LIMIT)
    : snaps.slice(0, DRAFT_HISTORY_LIMIT);
}

function normalizeDraftBatch(
  raw: Partial<LlmDraft> & { items?: LlmDraftItem[] },
): LlmDraft | null {
  if (!Array.isArray(raw.items) || !raw.items.length) return null;
  return {
    id: raw.id ? String(raw.id) : createDraftBatchId(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    source: raw.source || "",
    items: raw.items.map((item) =>
      normalizeDraftItem({ ...item, clientKey: String(item.clientKey) }),
    ),
    past: normalizeDraftHistory(raw.past, "past"),
    future: normalizeDraftHistory(raw.future, "future"),
  };
}

function migrateStore(raw: LegacyLlmDraft | undefined): LlmDraft[] {
  if (!raw) return [];
  if (Array.isArray(raw.drafts)) {
    return raw.drafts
      .map((batch) => normalizeDraftBatch(batch))
      .filter((batch): batch is LlmDraft => Boolean(batch));
  }
  const legacy = normalizeDraftBatch({
    id: createDraftBatchId(),
    updatedAt: raw.updatedAt,
    source: raw.source,
    items: raw.items,
  });
  return legacy ? [legacy] : [];
}

export async function getLlmDrafts(): Promise<LlmDraft[]> {
  const raw = await idbGet<LegacyLlmDraft>(DRAFT_KEY);
  const drafts = migrateStore(raw);
  const needsRewrite =
    Boolean(raw) &&
    (!Array.isArray(raw?.drafts) ||
      drafts.some((batch, index) => batch.id !== raw?.drafts?.[index]?.id));
  if (needsRewrite) {
    await saveLlmDrafts(drafts);
  }
  return drafts;
}

/** @deprecated 兼容旧调用，返回第一批 */
export async function getLlmDraft(): Promise<LlmDraft | null> {
  const drafts = await getLlmDrafts();
  return drafts[0] || null;
}

export async function saveLlmDrafts(drafts: LlmDraft[]): Promise<LlmDraft[]> {
  const next = drafts
    .map((batch) =>
      normalizeDraftBatch({
        ...batch,
        updatedAt: batch.updatedAt || new Date().toISOString(),
      }),
    )
    .filter((batch): batch is LlmDraft => Boolean(batch));
  if (!next.length) {
    await idbDelete(DRAFT_KEY);
    return [];
  }
  const store: LlmDraftStore = { drafts: next };
  await idbSet(DRAFT_KEY, store);
  return next;
}

export async function upsertLlmDraft(batch: LlmDraft): Promise<LlmDraft[]> {
  const drafts = await getLlmDrafts();
  const normalized = normalizeDraftBatch({
    ...batch,
    updatedAt: new Date().toISOString(),
  });
  if (!normalized) {
    return removeLlmDraftBatch(batch.id);
  }
  const index = drafts.findIndex((row) => row.id === normalized.id);
  const next =
    index >= 0
      ? drafts.map((row, i) => (i === index ? normalized : row))
      : [...drafts, normalized];
  return saveLlmDrafts(next);
}

export async function removeLlmDraftBatch(id: string): Promise<LlmDraft[]> {
  const drafts = await getLlmDrafts();
  return saveLlmDrafts(drafts.filter((batch) => batch.id !== id));
}

export async function saveLlmDraft(draft: LlmDraft): Promise<LlmDraft> {
  const saved = await upsertLlmDraft(draft);
  return saved.find((batch) => batch.id === draft.id) || draft;
}

export async function clearLlmDraft(): Promise<void> {
  await idbDelete(DRAFT_KEY);
}

export async function removeLlmDraftItems(
  clientKeys: string[],
  batchId?: string,
): Promise<LlmDraft[]> {
  const drafts = await getLlmDrafts();
  const drop = new Set(clientKeys);
  const next = drafts
    .map((batch) => {
      if (batchId && batch.id !== batchId) return batch;
      return {
        ...batch,
        items: batch.items.filter((item) => !drop.has(item.clientKey)),
      };
    })
    .filter((batch) => batch.items.length);
  return saveLlmDrafts(next);
}

export function collectDraftHistoryItems(
  batch:
    | {
        items?: LlmDraftItem[];
        past?: LlmDraftHistory;
        future?: LlmDraftHistory;
      }
    | null
    | undefined,
): LlmDraftItem[] {
  if (!batch) return [];
  return [
    ...(batch.items || []),
    ...(batch.past || []).flat(),
    ...(batch.future || []).flat(),
  ];
}

export function collectDraftItems(
  drafts:
    | Array<{
        items?: LlmDraftItem[];
        past?: LlmDraftHistory;
        future?: LlmDraftHistory;
      }>
    | null
    | undefined,
): LlmDraftItem[] {
  if (!drafts?.length) return [];
  return drafts.flatMap((batch) => collectDraftHistoryItems(batch));
}

export function collectDraftVoucherIds(
  items: Array<{ voucherIds?: string[] }> | null | undefined,
): string[] {
  if (!items?.length) return [];
  const ids: string[] = [];
  items.forEach((item) => {
    normalizeVoucherIds(item.voucherIds).forEach((id) => ids.push(id));
  });
  return Array.from(new Set(ids));
}

export function collectAllDraftVoucherIds(
  drafts:
    | Array<{
        items?: Array<{ voucherIds?: string[] }>;
        past?: LlmDraftHistory;
        future?: LlmDraftHistory;
      }>
    | null
    | undefined,
): string[] {
  return collectDraftVoucherIds(collectDraftItems(drafts as LlmDraft[]));
}
