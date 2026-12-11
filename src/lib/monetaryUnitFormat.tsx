import { moneyFormat } from "lib/money";

/** @deprecated 请优先使用 lib/money 的 moneyFormat；保留默认导出兼容旧引用 */
const monetaryUnit = (amount: number, unit: boolean) =>
  moneyFormat(amount, unit);

export default monetaryUnit;
