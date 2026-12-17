import numeral from "numeral";
import type {
  AppData,
  ExploreTag,
  IncomeTag,
  Ledger,
  MainTag,
  RecordItem,
  ThemeKey,
} from "lib/types";
import { normalizeRecord, normalizeExploreTag } from "lib/types";
import { moneyRound } from "lib/money";
import type { SyncPullResponse, SyncPullEntity } from "./api";

const THEME_KEYS = new Set<ThemeKey>(["gold", "tao", "song", "mo"]);

function isDeleted(entity: SyncPullEntity): boolean {
  return Boolean(entity.deletedAt);
}

function upsertById<T extends { id: string }>(
  local: T[],
  remote: T[],
  removedIds: Set<string>,
): T[] {
  const map = new Map<string, T>();
  for (const item of local) {
    if (!removedIds.has(item.id)) map.set(item.id, item);
  }
  for (const item of remote) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

function toRecord(entity: SyncPullEntity): RecordItem | null {
  if (isDeleted(entity)) return null;
  const amountRaw = numeral(entity.amount as string | number).value();
  const amount = moneyRound(amountRaw == null ? 0 : amountRaw);
  const category =
    entity.category === "+" || entity.category === "-" ? entity.category : "-";
  const createAt =
    typeof entity.createAt === "string" && entity.createAt
      ? entity.createAt
      : new Date().toISOString();
  const ledgerId =
    typeof entity.ledgerId === "string" && entity.ledgerId
      ? entity.ledgerId
      : "main";
  return normalizeRecord({
    id: String(entity.id),
    category,
    base: typeof entity.base === "string" ? entity.base : "",
    exploreId: typeof entity.exploreId === "string" ? entity.exploreId : "",
    overlayExploreId:
      typeof entity.overlayExploreId === "string"
        ? entity.overlayExploreId
        : "",
    incomeTagId:
      typeof entity.incomeTagId === "string" ? entity.incomeTagId : "",
    amount,
    note: typeof entity.note === "string" ? entity.note : "",
    createAt,
    ledgerId,
    voucherIds: Array.isArray(entity.voucherIds)
      ? (entity.voucherIds as unknown[]).filter(
          (id): id is string => typeof id === "string",
        )
      : [],
  });
}

function toLedger(entity: SyncPullEntity): Ledger | null {
  if (isDeleted(entity)) return null;
  const themeKey = THEME_KEYS.has(entity.themeKey as ThemeKey)
    ? (entity.themeKey as ThemeKey)
    : "gold";
  return {
    id: String(entity.id),
    name: typeof entity.name === "string" && entity.name ? entity.name : "账簿",
    themeKey,
    archived: Boolean(entity.archived),
  };
}

function toMainTag(entity: SyncPullEntity): MainTag | null {
  if (isDeleted(entity)) return null;
  return {
    id: String(entity.id),
    name:
      typeof entity.name === "string" && entity.name
        ? entity.name
        : String(entity.id),
  };
}

function toExploreTag(entity: SyncPullEntity): ExploreTag | null {
  if (isDeleted(entity)) return null;
  return normalizeExploreTag({
    id: String(entity.id),
    text: typeof entity.text === "string" ? entity.text : "",
    parent: typeof entity.parent === "string" ? entity.parent : "其他",
  });
}

function toIncomeTag(entity: SyncPullEntity): IncomeTag | null {
  if (isDeleted(entity)) return null;
  return {
    id: String(entity.id),
    text: typeof entity.text === "string" ? entity.text : "",
  };
}

/**
 * Merge cloud pull into local AppData.
 * Same id: remote overwrites (call after push so local edits are already on server).
 * Remote soft-deleted: removed from local collections.
 */
export function applyPullToAppData(
  local: AppData,
  pull: SyncPullResponse,
): AppData {
  const remoteRecords = (pull.records || [])
    .map(toRecord)
    .filter((r): r is RecordItem => Boolean(r));
  const removedRecordIds = new Set(
    (pull.records || []).filter(isDeleted).map((e) => String(e.id)),
  );

  const remoteLedgers = (pull.ledgers || [])
    .map(toLedger)
    .filter((l): l is Ledger => Boolean(l));
  const removedLedgerIds = new Set(
    (pull.ledgers || []).filter(isDeleted).map((e) => String(e.id)),
  );

  const remoteMainTags = (pull.mainTags || [])
    .map(toMainTag)
    .filter((t): t is MainTag => Boolean(t));
  const removedMainTagIds = new Set(
    (pull.mainTags || []).filter(isDeleted).map((e) => String(e.id)),
  );

  const remoteExploreTags = (pull.exploreTags || [])
    .map(toExploreTag)
    .filter((t): t is ExploreTag => Boolean(t));
  const removedExploreTagIds = new Set(
    (pull.exploreTags || []).filter(isDeleted).map((e) => String(e.id)),
  );

  const remoteIncomeTags = (pull.incomeTags || [])
    .map(toIncomeTag)
    .filter((t): t is IncomeTag => Boolean(t));
  const removedIncomeTagIds = new Set(
    (pull.incomeTags || []).filter(isDeleted).map((e) => String(e.id)),
  );

  return {
    ...local,
    version: 2,
    records: upsertById(local.records, remoteRecords, removedRecordIds),
    ledgers: upsertById(local.ledgers, remoteLedgers, removedLedgerIds),
    mainTags: upsertById(local.mainTags, remoteMainTags, removedMainTagIds),
    exploreTags: upsertById(
      local.exploreTags,
      remoteExploreTags,
      removedExploreTagIds,
    ),
    incomeTags: upsertById(
      local.incomeTags,
      remoteIncomeTags,
      removedIncomeTagIds,
    ),
    meta: { ...local.meta },
  };
}
