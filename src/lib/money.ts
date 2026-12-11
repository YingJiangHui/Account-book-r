import numeral from "numeral";

/** 金额相加（经 numeral，避免原生浮点连加误差） */
export const moneyAdd = (a: number, b: number): number => {
  const value = numeral(a).add(b).value();
  return value == null ? 0 : value;
};

/** 金额列表求和 */
export const moneySum = (amounts: Array<number | undefined | null>): number =>
  amounts.reduce<number>((sum, item) => moneyAdd(sum, Number(item) || 0), 0);

/** 规范到分（两位小数） */
export const moneyRound = (amount: number): number => {
  const formatted = numeral(amount).format("0.00");
  return numeral(formatted).value() ?? 0;
};

/**
 * 金额展示。unit=true 且绝对值 ≥ 10000 时用「万」简写。
 */
export const moneyFormat = (amount: number, unit = false): string => {
  const n = moneyRound(Number(amount) || 0);
  if (!n) return "0.00";
  if (unit && Math.abs(n) >= 10000) {
    return `${numeral(n / 10000).format("0.00")}万`;
  }
  return numeral(n).format("0.00");
};
