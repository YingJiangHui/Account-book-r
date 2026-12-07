type Category = "-" | "+";

type BaseCategory = "衣" | "食" | "住" | "行" | "医" | "";

type ThemeKey = "gold" | "tao" | "song" | "mo";

type ExpenseTagParent = Exclude<BaseCategory, ""> | "探索";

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
  incomeTagId: string;
  amount: number;
  note: string;
  createAt: string;
  ledgerId: string;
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
