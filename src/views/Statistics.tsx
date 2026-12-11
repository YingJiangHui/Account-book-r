import React, { memo, useContext, useEffect, useMemo, useState } from "react";
import Layout from "../component/common/Layout";
import CollectAccounts from "../component/StatisticsComponent/CollectAccounts";
import AccountsRateOfTag from "../component/StatisticsComponent/AccountsRateOfTag";
import AccountsCompareChart from "../component/StatisticsComponent/AccountsCompareChart";
import DelayedReady from "../component/common/DelayedReady";
import { StatisticsPageSkeleton } from "../component/common/Skeleton";
import dayjs from "dayjs";
import Context from "contexts/context";
import { MAIN_LEDGER_ID } from "lib/types";
import { themePresets } from "lib/themeTokens";
import { cn } from "lib/utils";
import { PeriodValue } from "component/PopUp/PopUpMonthBox";

const Statistics = memo(() => {
  const {
    getAmount,
    allRecords,
    filterDateRecord,
    categoryRecords,
    computerAmount,
    ledgers,
    currentLedgerId,
    findExploreTag,
    findIncomeTag,
    findMainTag,
  } = useContext(Context);

  const [statsLedgerId, setStatsLedgerId] = useState(currentLedgerId);
  const [period, setPeriod] = useState<PeriodValue>(
    currentLedgerId === MAIN_LEDGER_ID
      ? { mode: "month", date: dayjs() }
      : { mode: "all" },
  );

  useEffect(() => {
    setStatsLedgerId(currentLedgerId);
    if (currentLedgerId === MAIN_LEDGER_ID) {
      setPeriod({ mode: "month", date: dayjs() });
    } else {
      setPeriod({ mode: "all" });
    }
  }, [currentLedgerId]);

  const ledgerRecords = useMemo(
    () => allRecords.filter((r) => r.ledgerId === statsLedgerId),
    [allRecords, statsLedgerId],
  );

  const recordList = useMemo(() => {
    if (period.mode === "month") {
      return filterDateRecord(
        ledgerRecords,
        period.date.format("YYYY年MM月"),
        "month",
      );
    }
    if (period.mode === "year") {
      return filterDateRecord(ledgerRecords, `${period.year}年`, "year");
    }
    return ledgerRecords;
  }, [ledgerRecords, period, filterDateRecord]);

  const amount = useMemo(() => {
    const obj = categoryRecords(recordList);
    return { "+": getAmount(obj["+"]), "-": getAmount(obj["-"]) };
  }, [recordList, categoryRecords, getAmount]);

  const chartAmount = useMemo(() => {
    const raw = computerAmount(recordList, "tag");
    const mapKeys = (side: { [key: string]: number }) =>
      Object.fromEntries(
        Object.entries(side).map(([key, value]) => {
          if (key.includes("+")) {
            const [base, exploreId] = key.split("+");
            const baseName = findMainTag(base)?.name || base;
            const subName = findExploreTag(exploreId)?.text || exploreId;
            return [
              `${baseName}${baseName && exploreId ? "·" : ""}${subName}`,
              value,
            ];
          }
          const main = findMainTag(key);
          if (main) return [main.name, value];
          if (key.startsWith("income-") || findIncomeTag(key)) {
            return [findIncomeTag(key)?.text || key, value];
          }
          if (key.startsWith("explore-")) {
            return [findExploreTag(key)?.text || key, value];
          }
          return [key, value];
        }),
      );
    return { "+": mapKeys(raw["+"]), "-": mapKeys(raw["-"]) };
  }, [recordList, computerAmount, findExploreTag, findIncomeTag, findMainTag]);

  const orderedLedgers = useMemo(() => {
    const active = ledgers.filter((l) => !l.archived);
    const archived = ledgers.filter((l) => l.archived);
    return [...active, ...archived];
  }, [ledgers]);

  const selectedLedger =
    ledgers.find((l) => l.id === statsLedgerId) || ledgers[0];
  const chartDate =
    period.mode === "month"
      ? period.date
      : period.mode === "year"
        ? dayjs(`${period.year}-01-01`)
        : dayjs();

  return (
    <Layout>
      <DelayedReady
        resetKey={statsLedgerId}
        skeleton={<StatisticsPageSkeleton />}
      >
        <div className="space-y-2 bg-white px-4 py-3">
          <div className="text-sm text-muted">
            统计账本 · {selectedLedger?.name}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {orderedLedgers.map((ledger) => (
              <button
                key={ledger.id}
                type="button"
                className={cn(
                  "whitespace-nowrap rounded-full border px-3 py-1.5 text-xs",
                  statsLedgerId === ledger.id
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-card text-muted",
                )}
                onClick={() => {
                  setStatsLedgerId(ledger.id);
                  if (ledger.id === MAIN_LEDGER_ID) {
                    setPeriod({ mode: "month", date: dayjs() });
                  } else {
                    setPeriod({ mode: "all" });
                  }
                }}
              >
                <span
                  className="mr-1 inline-block h-2 w-2 rounded-full"
                  style={{
                    background: themePresets[ledger.themeKey].primary,
                  }}
                />
                {ledger.name}
                {ledger.archived ? "（归档）" : ""}
              </button>
            ))}
          </div>
        </div>

        <CollectAccounts
          onChange={(value) => setPeriod(value)}
          value={amount}
          period={period}
        />

        <AccountsRateOfTag value={chartAmount} totalAmount={amount} />

        <AccountsCompareChart
          startDate={chartDate}
          title="每日对比"
          unitTime="day"
          value={computerAmount(recordList, "day")}
          themeKey={selectedLedger?.themeKey}
        />
        <AccountsCompareChart
          startDate={chartDate}
          title="每月对比"
          unitTime="month"
          value={computerAmount(ledgerRecords, "month")}
          themeKey={selectedLedger?.themeKey}
        />
      </DelayedReady>
    </Layout>
  );
});

export default Statistics;
