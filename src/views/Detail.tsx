import React, {
  FC,
  memo,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Layout from "../component/common/Layout";
import OpenRecordButton from "../component/ComponentDetail/OpenRecordButton";
import KeepAccounts from "component/KeepAccounts/KeepAccounts";
import Records from "component/ComponentDetail/Records";
import { Header, Wrapper } from "component/ComponentDetail/style";
import Tooltip from "../component/PopUp/Tooltip";
import dayjs from "dayjs";
import PopUpMonthBox, { PeriodValue } from "../component/PopUp/PopUpMonthBox";
import "style/animation.scss";
import NotData from "../component/common/NotData";
import DelayedReady from "../component/common/DelayedReady";
import { DetailPageSkeleton } from "../component/common/Skeleton";
import monetaryUnit from "lib/monetaryUnitFormat";
import Context from "contexts/context";
import { MAIN_LEDGER_ID } from "lib/types";

type DayGroup = {
  date: string;
  items: RecordItem[];
};

const Detail: FC = memo(() => {
  const {
    createRecord,
    deleteRecord,
    getAmount,
    records,
    categoryRecords,
    filterDateRecord,
    currentLedgerId,
  } = useContext(Context);

  const [visibleAccounts, setVisibleAccounts] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(false);
  const [visibleTip, setVisibleTip] = useState(false);
  const [periodLabel, setPeriodLabel] = useState(
    currentLedgerId === MAIN_LEDGER_ID
      ? dayjs().format("YYYY年MM月")
      : "全部时间",
  );
  const [period, setPeriod] = useState<PeriodValue>(
    currentLedgerId === MAIN_LEDGER_ID
      ? { mode: "month", date: dayjs() }
      : { mode: "all" },
  );

  useEffect(() => {
    if (currentLedgerId === MAIN_LEDGER_ID) {
      setPeriod({ mode: "month", date: dayjs() });
      setPeriodLabel(dayjs().format("YYYY年MM月"));
    } else {
      setPeriod({ mode: "all" });
      setPeriodLabel("全部时间");
    }
  }, [currentLedgerId]);

  // 同步派生，避免 useEffect 首帧 recordGroup=[] 闪「暂无记录」
  const recordList = useMemo(() => {
    let rs = records || [];
    if (period.mode === "month") {
      rs = filterDateRecord(rs, period.date.format("YYYY年MM月"), "month");
    } else if (period.mode === "year") {
      rs = filterDateRecord(rs, `${period.year}年`, "year");
    }
    return rs;
  }, [records, period, filterDateRecord]);

  const amount = useMemo(() => {
    const groups = categoryRecords(recordList);
    return { "+": getAmount(groups["+"]), "-": getAmount(groups["-"]) };
  }, [recordList, categoryRecords, getAmount]);

  const recordGroup = useMemo(() => {
    const map: { [key: string]: RecordItem[] } = {};
    recordList.forEach((item) => {
      const day = dayjs(item.createAt).format("YYYY-MM-DD");
      if (!map[day]) map[day] = [];
      map[day].push(item);
    });
    return Object.keys(map)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((date) => ({ date, items: map[date] })) as DayGroup[];
  }, [recordList]);

  const emptyState = useMemo(() => {
    if (
      currentLedgerId !== MAIN_LEDGER_ID &&
      (!records || records.length === 0)
    ) {
      return {
        text: "这次还没有花费",
        hint: "记下第一笔，旅途账目就清晰了",
      };
    }
    return {
      text: "暂无记账记录",
      hint: "点右下角加号，轻松记一笔",
    };
  }, [currentLedgerId, records]);

  return (
    <>
      <Layout>
        <Header>
          <button type="button" onClick={() => setVisibleMonth(true)}>
            {periodLabel}
          </button>
          <ol>
            <li>总支出￥{monetaryUnit(amount["-"], true)}</li>
            <li>总收入￥{monetaryUnit(amount["+"], true)}</li>
          </ol>
        </Header>
        <Wrapper>
          <DelayedReady
            resetKey={currentLedgerId}
            skeleton={<DetailPageSkeleton />}
          >
            {recordGroup.length === 0 ? (
              <NotData text={emptyState.text} hint={emptyState.hint} />
            ) : (
              recordGroup.map((group) => (
                <Records
                  onRemove={(id: string) => {
                    deleteRecord(id);
                  }}
                  key={group.date}
                  records={group.items}
                />
              ))
            )}
          </DelayedReady>
        </Wrapper>
      </Layout>
      <OpenRecordButton onClick={() => setVisibleAccounts(true)} />

      <KeepAccounts
        mode="create"
        ensure={(record: RecordItem) => {
          createRecord(record);
          setVisibleTip(true);
        }}
        isVisible={(value: boolean) => {
          setVisibleAccounts(value);
        }}
        show={visibleAccounts}
      />
      <PopUpMonthBox
        show={visibleMonth}
        close={() => setVisibleMonth(false)}
        value={period}
        onChange={(next) => {
          setPeriod(next);
          if (next.mode === "month") {
            setPeriodLabel(next.date.format("YYYY年MM月"));
          } else if (next.mode === "year") {
            setPeriodLabel(`${next.year}年全年`);
          } else {
            setPeriodLabel("全部时间");
          }
        }}
      />
      <Tooltip
        onChange={(value: boolean) => setVisibleTip(value)}
        value="记一笔"
        inProp={visibleTip}
      />
    </>
  );
});

export default Detail;
