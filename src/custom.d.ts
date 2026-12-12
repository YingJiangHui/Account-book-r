type Category = "-" | "+";

/** 支出主标签 id，空字符串表示未选 */
type BaseCategory = string;

type ThemeKey = "gold" | "tao" | "song" | "mo";

/** 支出子标签归属的主标签 id */
type ExpenseTagParent = string;

type MainTag = {
  id: string;
  name: string;
};

type ExploreTag = {
  id: string;
  text: string;
  parent: ExpenseTagParent;
};

type IncomeTag = {
  id: string;
  text: string;
};

type Ledger = {
  id: string;
  name: string;
  themeKey: ThemeKey;
  archived: boolean;
};

type RecordItem = {
  id: number;
  category: Category;
  base: BaseCategory;
  exploreId: string;
  overlayExploreId: string;
  incomeTagId: string;
  amount: number;
  note: string;
  createAt: string;
  ledgerId: string;
  voucherIds: string[];
};

/** @deprecated 兼容旧组件引用，新代码用 ExploreTag / IncomeTag */
type TagItem = {
  id: number;
  icon: string;
  text: string;
  category: Category;
};

type CategoryRecordAmount = {
  "+": { [key: string]: number };
  "-": { [key: string]: number };
};
