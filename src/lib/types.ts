export type Category = "-" | "+";

export type BaseCategory = "衣" | "食" | "住" | "行" | "医" | "";

export type ThemeKey = "gold" | "tao" | "song" | "mo";

/** 支出子标签归属：衣食住行医或探索 */
export type ExpenseTagParent = Exclude<BaseCategory, ""> | "探索";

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
  /** 探索子标签 id，未选为空字符串 */
  exploreId: string;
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
  "医",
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
  "医",
  "探索",
];

export function normalizeExploreTag(
  tag: Partial<ExploreTag> & Pick<ExploreTag, "id" | "text">,
): ExploreTag {
  const parent = tag.parent;
  if (
    parent === "衣" ||
    parent === "食" ||
    parent === "住" ||
    parent === "行" ||
    parent === "医" ||
    parent === "探索"
  ) {
    return { id: tag.id, text: tag.text, parent };
  }
  return { id: tag.id, text: tag.text, parent: "探索" };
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
