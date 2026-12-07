export type Category = "-" | "+";

export type BaseCategory = "衣" | "食" | "住" | "行" | "";

export type ThemeKey = "gold" | "tao" | "song" | "mo";

/** 支出子标签归属：衣食住行或其他 */
export type ExpenseTagParent = Exclude<BaseCategory, ""> | "其他";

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
  id: number;
  category: Category;
  /** 支出基本类，收入为空 */
  base: BaseCategory;
  /** 支出子标签 id 列表 */
  exploreIds: string[];
  /** 收入标签 id，支出为空字符串 */
  incomeTagId: string;
  amount: number;
  note: string;
  createAt: string;
  ledgerId: string;
};

export type AppMeta = {
  recordMaxId: number;
  exploreTagMaxId: number;
  incomeTagMaxId: number;
  ledgerMaxId: number;
  currentLedgerId: string;
  /** 记账时子标签是否可多选 */
  allowMultiTag: boolean;
};

export type AppData = {
  version: 2;
  records: RecordItem[];
  ledgers: Ledger[];
  exploreTags: ExploreTag[];
  incomeTags: IncomeTag[];
  meta: AppMeta;
};

export const MAIN_LEDGER_ID = "main";

export const BASE_OPTIONS: Exclude<BaseCategory, "">[] = [
  "衣",
  "食",
  "住",
  "行",
];

export const DEFAULT_EXPLORE_TAGS: ExploreTag[] = [
  { id: "explore-1", text: "房租", parent: "住" },
  { id: "explore-2", text: "加油", parent: "行" },
  { id: "explore-3", text: "地铁", parent: "行" },
];

export const EXPENSE_TAG_PARENTS: ExpenseTagParent[] = [
  "衣",
  "食",
  "住",
  "行",
  "其他",
];

export function normalizeExpenseParent(parent: unknown): ExpenseTagParent {
  if (
    parent === "衣" ||
    parent === "食" ||
    parent === "住" ||
    parent === "行" ||
    parent === "其他"
  ) {
    return parent;
  }
  // 兼容旧版：探索→其他，医→其他
  if (parent === "探索" || parent === "医") return "其他";
  return "其他";
}

export function normalizeExploreTag(
  tag: Partial<ExploreTag> & Pick<ExploreTag, "id" | "text">,
): ExploreTag {
  return {
    id: tag.id,
    text: tag.text,
    parent: normalizeExpenseParent(tag.parent),
  };
}

export function normalizeBaseCategory(base: unknown): BaseCategory {
  if (base === "衣" || base === "食" || base === "住" || base === "行")
    return base;
  // 去掉医大类
  return "";
}

export function normalizeRecord(
  raw: Partial<RecordItem> & {
    id: number;
    category: Category;
    amount: number;
    createAt: string;
    ledgerId: string;
    exploreId?: string;
  },
): RecordItem {
  const fromLegacy = raw.exploreId ? [raw.exploreId] : [];
  const exploreIds = Array.isArray(raw.exploreIds)
    ? raw.exploreIds.filter(
        (id): id is string => typeof id === "string" && Boolean(id),
      )
    : fromLegacy;
  return {
    id: raw.id,
    category: raw.category,
    base: normalizeBaseCategory(raw.base),
    exploreIds: Array.from(new Set(exploreIds)),
    incomeTagId: raw.incomeTagId || "",
    amount: raw.amount,
    note: raw.note || "",
    createAt: raw.createAt,
    ledgerId: raw.ledgerId,
  };
}

export const DEFAULT_INCOME_TAGS: IncomeTag[] = [
  { id: "income-1", text: "薪水" },
  { id: "income-2", text: "其他" },
];

export const DEFAULT_MAIN_LEDGER: Ledger = {
  id: MAIN_LEDGER_ID,
  name: "账簿",
  themeKey: "gold",
  archived: false,
};
