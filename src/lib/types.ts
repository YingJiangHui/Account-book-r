export type Category = '-' | '+';

export type BaseCategory = '衣' | '食' | '住' | '行' | '';

export type ThemeKey = 'gold' | 'tao' | 'song' | 'mo';

export type ExploreTag = {
  id: string;
  text: string;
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

export const MAIN_LEDGER_ID = 'main';

export const BASE_OPTIONS: Exclude<BaseCategory, ''>[] = ['衣', '食', '住', '行'];

export const DEFAULT_EXPLORE_TAGS: ExploreTag[] = [
  {id: 'explore-1', text: '种菜'},
  {id: 'explore-2', text: '制皂'},
  {id: 'explore-3', text: '手工'},
  {id: 'explore-4', text: '活动'},
  {id: 'explore-5', text: '自我投资'},
];

export const DEFAULT_INCOME_TAGS: IncomeTag[] = [
  {id: 'income-1', text: '薪水'},
  {id: 'income-2', text: '其他'},
];

export const DEFAULT_MAIN_LEDGER: Ledger = {
  id: MAIN_LEDGER_ID,
  name: '账簿',
  themeKey: 'gold',
  archived: false,
};
