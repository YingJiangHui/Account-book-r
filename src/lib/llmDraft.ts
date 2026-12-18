import { Category, normalizeVoucherIds } from "./types";
import { idbDelete, idbGet, idbSet } from "./db";
import { newUlid } from "./ulid";
import { moneyRound } from "./money";

const DRAFT_KEY = "llmDraft";

export type LlmDraftItem = {
  clientKey: string;
  amount: number;
  createAt: string;
  note: string;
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

export type LlmDraft = {
  updatedAt: string;
  source: LlmDraftSource;
  items: LlmDraftItem[];
};

export function createDraftClientKey(): string {
  return `draft-${newUlid()}`;
}

export function normalizeDraftItem(
  raw: Partial<LlmDraftItem> & Pick<LlmDraftItem, "clientKey">,
): LlmDraftItem {
  return {
    clientKey: String(raw.clientKey),
    amount: moneyRound(Number(raw.amount) || 0),
    createAt: raw.createAt || "",
    note: raw.note || "",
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

export async function getLlmDraft(): Promise<LlmDraft | null> {
  const raw = await idbGet<LlmDraft>(DRAFT_KEY);
  if (!raw || !Array.isArray(raw.items)) return null;
  return {
    updatedAt: raw.updatedAt || "",
    source: raw.source || "",
    items: raw.items.map((item) =>
      normalizeDraftItem({ ...item, clientKey: String(item.clientKey) }),
    ),
  };
}

export async function saveLlmDraft(draft: LlmDraft): Promise<LlmDraft> {
  const next: LlmDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
    items: draft.items.map((item) => normalizeDraftItem({ ...item })),
  };
  await idbSet(DRAFT_KEY, next);
  return next;
}

export async function clearLlmDraft(): Promise<void> {
  await idbDelete(DRAFT_KEY);
}

export async function removeLlmDraftItems(
  clientKeys: string[],
): Promise<LlmDraft | null> {
  const draft = await getLlmDraft();
  if (!draft) return null;
  const drop = new Set(clientKeys);
  const items = draft.items.filter((item) => !drop.has(item.clientKey));
  if (!items.length) {
    await clearLlmDraft();
    return null;
  }
  return saveLlmDraft({ ...draft, items });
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
