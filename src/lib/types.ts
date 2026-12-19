export type Category = "-" | "+";

/** 支出主标签 id，空字符串表示未选 */
export type BaseCategory = string;

export type ThemeKey = "gold" | "tao" | "song" | "mo";

/** 支出子标签归属的主标签 id */
export type ExpenseTagParent = string;

export type MainTag = {
  id: string;
  name: string;
};

export type ExploreTag = {
  id: string;
  text: string;
  parent: ExpenseTagParent;
};

export type IncomeTag = {
  id: string;
  text: string;
};

export type Ledger = {
  id: string;
  name: string;
  themeKey: ThemeKey;
  archived: boolean;
};

export type RecordItem = {
  /** Client ULID string (legacy numeric ids coerced via String on load) */
  id: string;
  category: Category;
  /** 支出主标签 id（衣食住行），收入为空 */
  base: BaseCategory;
  /** 衣食住行下的子标签 id，未选为空字符串 */
  exploreId: string;
  /**
   * 探索/其他下的叠加子标签 id，可与 base+exploreId 并存；
   * 未选为空字符串
   */
  overlayExploreId: string;
  /** 收入标签 id，支出为空字符串 */
  incomeTagId: string;
  amount: number;
  note: string;
  createAt: string;
  ledgerId: string;
  /** 凭证图片 id 列表，Blob 存 IndexedDB vouchers */
  voucherIds: string[];
};

export const MAX_VOUCHERS_PER_RECORD = 2;

export const VOUCHER_LIMIT_HINT = `最多上传${MAX_VOUCHERS_PER_RECORD}张凭证，重复上传将忽略`;

export function normalizeVoucherIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw
    .filter((id): id is string => typeof id === "string" && Boolean(id))
    .slice(0, MAX_VOUCHERS_PER_RECORD);
  return Array.from(new Set(ids));
}

export function normalizeRecord(
  raw: Partial<RecordItem> &
    Pick<RecordItem, "id" | "category" | "amount" | "createAt" | "ledgerId">,
): RecordItem {
  return {
    id: String(raw.id),
    category: raw.category,
    base: raw.base || "",
    exploreId: raw.exploreId || "",
    overlayExploreId: raw.overlayExploreId || "",
    incomeTagId: raw.incomeTagId || "",
    amount: raw.amount,
    note: raw.note || "",
    createAt: raw.createAt,
    ledgerId: raw.ledgerId,
    voucherIds: normalizeVoucherIds(raw.voucherIds),
  };
}

export type AppMeta = {
  recordMaxId: number;
  exploreTagMaxId: number;
  incomeTagMaxId: number;
  ledgerMaxId: number;
  mainTagMaxId: number;
  currentLedgerId: string;
};

export type AppData = {
  version: 2;
  records: RecordItem[];
  ledgers: Ledger[];
  exploreTags: ExploreTag[];
  incomeTags: IncomeTag[];
  mainTags: MainTag[];
  meta: AppMeta;
};

export const MAIN_LEDGER_ID = "main";

/**
 * 默认主标签：
 * 衣食住行 = 基本需求；探索 = 精神/能力探索；其他 = 基本需求外的杂项
 * 探索/其他可与衣食住行同时选中（overlay），互不覆盖 base
 */
export const DEFAULT_MAIN_TAGS: MainTag[] = [
  { id: "衣", name: "衣" },
  { id: "食", name: "食" },
  { id: "住", name: "住" },
  { id: "行", name: "行" },
  { id: "探索", name: "探索" },
  { id: "其他", name: "其他" },
];

/** 可与衣食住行并存的叠加标签 */
export const OVERLAY_MAIN_TAG_IDS = new Set(["探索", "其他"]);

export const isOverlayMainTag = (id?: string | null): boolean =>
  Boolean(id && OVERLAY_MAIN_TAG_IDS.has(id));

/**
 * 旧数据把探索/其他子标签也写在 exploreId；拆到 overlayExploreId，与衣食住行子标签并存。
 */
export function splitOverlayExploreId(
  record: RecordItem,
  exploreTags: ExploreTag[],
): RecordItem {
  const next = { ...record };
  if (!next.exploreId) return next;
  const sub = exploreTags.find((tag) => tag.id === next.exploreId);
  if (!sub || !isOverlayMainTag(sub.parent)) return next;
  if (!next.overlayExploreId) {
    next.overlayExploreId = next.exploreId;
  }
  next.exploreId = "";
  return next;
}

export const DEFAULT_EXPLORE_TAGS: ExploreTag[] = [
  { id: "explore-1", text: "房租", parent: "住" },
  { id: "explore-2", text: "加油", parent: "行" },
  { id: "explore-3", text: "地铁", parent: "行" },
];

export function normalizeExploreTag(
  tag: Partial<ExploreTag> & Pick<ExploreTag, "id" | "text">,
): ExploreTag {
  const parent = tag.parent === "医" ? "其他" : tag.parent;
  return {
    id: tag.id,
    text: tag.text,
    parent: parent ? parent : "其他",
  };
}

export function normalizeMainTags(raw: MainTag[] | undefined): MainTag[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_MAIN_TAGS.map((tag) => ({ ...tag }));
  }
  return raw
    .filter((tag) => tag && tag.id && tag.name && tag.name.trim())
    .map((tag) => ({ id: String(tag.id), name: tag.name.trim() }));
}

export const DEFAULT_INCOME_TAGS: IncomeTag[] = [
  { id: "income-1", text: "薪水" },
  { id: "income-2", text: "理财" },
  { id: "income-3", text: "奖金" },
  { id: "income-4", text: "退款" },
  { id: "income-5", text: "转账" },
  { id: "income-6", text: "其他" },
];

export const DEFAULT_MAIN_LEDGER: Ledger = {
  id: MAIN_LEDGER_ID,
  name: "账簿",
  themeKey: "gold",
  archived: false,
};
