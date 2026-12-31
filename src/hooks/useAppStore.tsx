import { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  collectAllReferencedVoucherIds,
  getData,
  nextId,
  pruneOrphanVouchers,
  replaceAllData,
  saveData,
  snapshotExport,
  unlinkVouchersIfUnreferenced,
  validateImport,
} from "lib/db";
import {
  AppData,
  ExploreTag,
  ExpenseTagParent,
  IncomeTag,
  Ledger,
  MAIN_LEDGER_ID,
  MainTag,
  RecordItem,
  ThemeKey,
  normalizeExploreTag,
  normalizeMainTags,
  normalizeRecord,
  normalizeVoucherIds,
  splitOverlayExploreId,
} from "lib/types";
import { applyThemeKey } from "lib/themeTokens";
import { moneyAdd, moneyRound, moneySum } from "lib/money";
import { newUlid } from "lib/ulid";
import { DATA_SYNCED_EVENT, markDeleted, markDirty } from "lib/sync";
import useUpdate from "./useUpdate";

type CategoryRecords = { "+": RecordItem[]; "-": RecordItem[] };
type Options = "tag" | "day" | "month" | "base" | "explore";

const dateMap: { [key: string]: string } = {
  day: "YYYY年MM月DD日",
  month: "YYYY年MM月",
  year: "YYYY年",
};

function sortRecord(rs: RecordItem[]) {
  return [...rs].sort((a, b) => (a.createAt > b.createAt ? -1 : 1));
}

export type AppStore = {
  ready: boolean;
  records: RecordItem[];
  allRecords: RecordItem[];
  exploreTags: ExploreTag[];
  incomeTags: IncomeTag[];
  mainTags: MainTag[];
  ledgers: Ledger[];
  currentLedgerId: string;
  currentLedger: Ledger;
  setCurrentLedgerId: (id: string) => void;
  createRecord: (
    record: Omit<RecordItem, "id" | "ledgerId"> &
      Partial<Pick<RecordItem, "id" | "ledgerId">>,
  ) => string;
  deleteRecord: (id: string) => void;
  updateRecord: (id: string, record: Partial<RecordItem>) => void;
  findRecord: (id: string) => RecordItem | undefined;
  getAmount: (rs: RecordItem[]) => number;
  filterDateRecord: (
    rs: RecordItem[],
    date: string,
    type: "day" | "month" | "year" | "all",
  ) => RecordItem[];
  filterLedgerRecord: (rs: RecordItem[], ledgerId: string) => RecordItem[];
  categoryRecords: (rs: RecordItem[]) => CategoryRecords;
  categoryComputerAmount: (
    rs: RecordItem[],
    type: Options,
  ) => { [key: string]: number };
  computerAmount: (rs: RecordItem[], type: Options) => CategoryRecordAmount;
  createExploreTag: (text: string, parent: ExpenseTagParent) => ExploreTag;
  createIncomeTag: (text: string) => IncomeTag;
  deleteExploreTag: (id: string) => void;
  updateExploreTag: (id: string, text: string) => void;
  createMainTag: (name: string) => MainTag;
  updateMainTag: (id: string, name: string) => void;
  deleteMainTag: (id: string) => void;
  findMainTag: (id: string) => MainTag | undefined;
  findExploreTag: (id: string) => ExploreTag | undefined;
  findIncomeTag: (id: string) => IncomeTag | undefined;
  recordLabel: (record: RecordItem) => string;
  createLedger: (name: string, themeKey: ThemeKey) => Ledger;
  updateLedger: (
    id: string,
    patch: Partial<Pick<Ledger, "name" | "themeKey" | "archived">>,
  ) => void;
  archiveLedger: (id: string) => void;
  restoreLedger: (id: string) => void;
  deleteLedger: (id: string) => void;
  exportData: () => AppData;
  importData: (raw: unknown) => Promise<void>;
};

const useAppStore = (): AppStore => {
  const [ready] = useState(true);
  const [tick, setTick] = useState(0);
  const data = getData();
  const [exploreTags, setExploreTags] = useState<ExploreTag[]>(() =>
    data.exploreTags.map((t) => normalizeExploreTag(t)),
  );
  const [records, setRecords] = useState<RecordItem[]>(() => {
    const tags = data.exploreTags.map((t) => normalizeExploreTag(t));
    return sortRecord(
      data.records.map((r) => splitOverlayExploreId(normalizeRecord(r), tags)),
    );
  });
  const [incomeTags, setIncomeTags] = useState<IncomeTag[]>(() =>
    data.incomeTags.map((t) => ({ ...t })),
  );
  const [mainTags, setMainTags] = useState<MainTag[]>(() =>
    normalizeMainTags(data.mainTags).map((tag) => ({ ...tag })),
  );
  const [ledgers, setLedgers] = useState<Ledger[]>(() =>
    data.ledgers.map((l) => ({ ...l })),
  );
  const [currentLedgerId, setCurrentLedgerIdState] = useState(
    data.meta.currentLedgerId || MAIN_LEDGER_ID,
  );

  const persistAll = useCallback(async () => {
    const latest = getData();
    latest.records = records;
    latest.exploreTags = exploreTags;
    latest.incomeTags = incomeTags;
    latest.mainTags = mainTags;
    latest.ledgers = ledgers;
    latest.meta.currentLedgerId = currentLedgerId;
    await saveData(latest);
  }, [records, exploreTags, incomeTags, mainTags, ledgers, currentLedgerId]);

  useUpdate(() => {
    void persistAll();
  }, [
    records,
    exploreTags,
    incomeTags,
    mainTags,
    ledgers,
    currentLedgerId,
    tick,
  ]);

  useEffect(() => {
    const ledger = ledgers.find((l) => l.id === currentLedgerId) || ledgers[0];
    if (ledger) applyThemeKey(ledger.themeKey);
  }, [currentLedgerId, ledgers]);

  useEffect(() => {
    const reload = () => {
      const latest = getData();
      const tags = latest.exploreTags.map((t) => normalizeExploreTag(t));
      setExploreTags(tags);
      setRecords(
        sortRecord(
          latest.records.map((r) =>
            splitOverlayExploreId(normalizeRecord(r), tags),
          ),
        ),
      );
      setIncomeTags(latest.incomeTags.map((t) => ({ ...t })));
      setMainTags(
        normalizeMainTags(latest.mainTags).map((tag) => ({ ...tag })),
      );
      setLedgers(latest.ledgers.map((l) => ({ ...l })));
      setCurrentLedgerIdState(latest.meta.currentLedgerId || MAIN_LEDGER_ID);
    };
    window.addEventListener(DATA_SYNCED_EVENT, reload);
    return () => window.removeEventListener(DATA_SYNCED_EVENT, reload);
  }, []);

  const currentLedger = useMemo(() => {
    return (
      ledgers.find((l) => l.id === currentLedgerId) ||
      ledgers.find((l) => l.id === MAIN_LEDGER_ID) ||
      ledgers[0]
    );
  }, [ledgers, currentLedgerId]);

  const ledgerRecords = useMemo(
    () => records.filter((r) => r.ledgerId === currentLedgerId),
    [records, currentLedgerId],
  );

  const setCurrentLedgerId = (id: string) => {
    setCurrentLedgerIdState(id);
  };

  const createRecord: AppStore["createRecord"] = (record) => {
    const id = record.id ? String(record.id) : newUlid();
    const createAt =
      record.createAt || dayjs(new Date()).format("YYYY-MM-DDTHH:mm:ss");
    const next = splitOverlayExploreId(
      normalizeRecord({
        id,
        category: record.category,
        base: record.base || "",
        exploreId: record.exploreId || "",
        overlayExploreId: record.overlayExploreId || "",
        incomeTagId: record.incomeTagId || "",
        amount: record.amount,
        note: record.note || "",
        createAt,
        ledgerId: record.ledgerId || currentLedgerId,
        voucherIds: normalizeVoucherIds(record.voucherIds),
      }),
      exploreTags,
    );
    setRecords((rs) => sortRecord([...rs, next]));
    void markDirty("records", [id]);
    return id;
  };

  const deleteRecord = (id: string) => {
    setRecords((rs) => {
      const target = rs.find((r) => r.id === id);
      const next = rs.filter((r) => r.id !== id);
      if (target?.voucherIds?.length) {
        const recordVoucherMap: Record<string, string[]> = {};
        next.forEach((r) => {
          recordVoucherMap[r.id] = r.voucherIds || [];
        });
        void unlinkVouchersIfUnreferenced(target.voucherIds, {
          recordVoucherMap,
        });
      }
      void markDeleted("records", [id]);
      return next;
    });
  };

  const updateRecord = (id: string, patch: Partial<RecordItem>) => {
    setRecords((rs) =>
      sortRecord(
        rs.map((r) => {
          if (r.id !== id) return r;
          const next = splitOverlayExploreId(
            normalizeRecord({
              ...r,
              ...patch,
              id,
            }),
            exploreTags,
          );
          if (patch.voucherIds) {
            const keep = new Set(next.voucherIds);
            const removed = (r.voucherIds || []).filter(
              (vid) => !keep.has(vid),
            );
            if (removed.length) {
              const recordVoucherMap: Record<string, string[]> = {};
              rs.forEach((row) => {
                recordVoucherMap[row.id] =
                  row.id === id ? next.voucherIds : row.voucherIds || [];
              });
              void unlinkVouchersIfUnreferenced(removed, { recordVoucherMap });
            }
          }
          return next;
        }),
      ),
    );
    void markDirty("records", [id]);
  };

  const findRecord = (id: string) => records.find((r) => r.id === id);

  const getAmount = (rs: RecordItem[]) =>
    moneyRound(moneySum(rs.map((r) => r.amount)));

  const categoryRecords = (rs: RecordItem[]): CategoryRecords =>
    rs.reduce(
      (obj: CategoryRecords, item) => ({
        "+": obj["+"].concat(item.category === "+" ? [item] : []),
        "-": obj["-"].concat(item.category === "-" ? [item] : []),
      }),
      { "+": [], "-": [] },
    );

  const categoryComputerAmount = (rs: RecordItem[], type: Options) =>
    rs.reduce((obj: { [key: string]: number }, r) => {
      let key = "";
      if (type === "tag") {
        key =
          r.category === "+"
            ? r.incomeTagId || "其他"
            : [r.base, r.exploreId, r.overlayExploreId]
                .filter(Boolean)
                .join("+") || "未分类";
      } else if (type === "base") {
        key = mainTags.find((tag) => tag.id === r.base)?.name || "未分类";
      } else if (type === "explore") {
        key = r.exploreId || r.overlayExploreId || "无";
      } else {
        key = dayjs(r.createAt).format(dateMap[type]);
      }
      return {
        ...obj,
        [key]: key in obj ? moneyAdd(obj[key], r.amount) : r.amount,
      };
    }, {});

  const computerAmount = (
    rs: RecordItem[],
    type: Options,
  ): CategoryRecordAmount => {
    const { "+": a, "-": b } = categoryRecords(rs);
    return {
      "+": categoryComputerAmount(a, type),
      "-": categoryComputerAmount(b, type),
    };
  };

  const filterDateRecord = (
    rs: RecordItem[],
    date: string,
    type: "day" | "month" | "year" | "all",
  ) => {
    if (type === "all" || date === "全部" || date === "全年") return rs;
    const fmt = dateMap[type];
    return rs.filter((r) => dayjs(r.createAt).format(fmt) === date);
  };

  const filterLedgerRecord = (rs: RecordItem[], ledgerId: string) =>
    rs.filter((r) => r.ledgerId === ledgerId);

  const createExploreTag = (text: string, parent: ExpenseTagParent) => {
    const id = `explore-${nextId("exploreTagMaxId")}`;
    const tag: ExploreTag = { id, text, parent };
    setExploreTags((ts) => [...ts, tag]);
    void markDirty("exploreTags", [id]);
    return tag;
  };

  const createIncomeTag = (text: string) => {
    const id = `income-${nextId("incomeTagMaxId")}`;
    const tag = { id, text };
    setIncomeTags((ts) => [...ts, tag]);
    void markDirty("incomeTags", [id]);
    return tag;
  };

  const deleteExploreTag = (id: string) => {
    setExploreTags((ts) => ts.filter((t) => t.id !== id));
    const touched: string[] = [];
    setRecords((rs) =>
      rs.map((r) => {
        if (r.exploreId !== id && r.overlayExploreId !== id) return r;
        touched.push(r.id);
        return {
          ...r,
          exploreId: r.exploreId === id ? "" : r.exploreId,
          overlayExploreId: r.overlayExploreId === id ? "" : r.overlayExploreId,
        };
      }),
    );
    void markDeleted("exploreTags", [id]);
    if (touched.length) void markDirty("records", touched);
  };

  const updateExploreTag = (id: string, text: string) => {
    setExploreTags((ts) =>
      ts.map((t) => (t.id === id ? normalizeExploreTag({ ...t, text }) : t)),
    );
    void markDirty("exploreTags", [id]);
  };

  const findExploreTag = (id: string) => exploreTags.find((t) => t.id === id);
  const findIncomeTag = (id: string) => incomeTags.find((t) => t.id === id);
  const findMainTag = (id: string) => mainTags.find((tag) => tag.id === id);

  const createMainTag = (name: string) => {
    const id = `main-${nextId("mainTagMaxId")}`;
    const tag: MainTag = { id, name: name.trim() };
    setMainTags((ts) => {
      const otherIndex = ts.findIndex((item) => item.id === "其他");
      if (otherIndex < 0) return [...ts, tag];
      return [...ts.slice(0, otherIndex), tag, ...ts.slice(otherIndex)];
    });
    void markDirty("mainTags", [id]);
    return tag;
  };

  const updateMainTag = (id: string, name: string) => {
    const nextName = name.trim();
    if (!nextName) return;
    setMainTags((ts) =>
      ts.map((tag) => (tag.id === id ? { ...tag, name: nextName } : tag)),
    );
    void markDirty("mainTags", [id]);
  };

  const deleteMainTag = (id: string) => {
    const childIds = exploreTags
      .filter((tag) => tag.parent === id)
      .map((tag) => tag.id);
    const childIdSet = new Set(childIds);
    setMainTags((ts) => ts.filter((tag) => tag.id !== id));
    setExploreTags((ts) => ts.filter((tag) => tag.parent !== id));
    const touched: string[] = [];
    setRecords((rs) =>
      rs.map((record) => {
        const clearBase = record.base === id;
        const clearSub = childIdSet.has(record.exploreId);
        const clearOverlay = childIdSet.has(record.overlayExploreId);
        if (!clearBase && !clearSub && !clearOverlay) return record;
        touched.push(record.id);
        return {
          ...record,
          base: clearBase ? "" : record.base,
          exploreId: clearSub ? "" : record.exploreId,
          overlayExploreId: clearOverlay ? "" : record.overlayExploreId,
        };
      }),
    );
    void markDeleted("mainTags", [id]);
    if (childIds.length) void markDeleted("exploreTags", childIds);
    if (touched.length) void markDirty("records", touched);
  };

  const recordLabel = (record: RecordItem) => {
    if (record.category === "+") {
      return findIncomeTag(record.incomeTagId)?.text || "收入";
    }
    const parts: string[] = [];
    const main = findMainTag(record.base);
    if (main) parts.push(main.name);
    if (record.exploreId) {
      const sub = findExploreTag(record.exploreId);
      if (sub) parts.push(sub.text);
    }
    if (record.overlayExploreId) {
      const overlaySub = findExploreTag(record.overlayExploreId);
      if (overlaySub) {
        const overlayMain = findMainTag(overlaySub.parent);
        if (overlayMain) parts.push(overlayMain.name);
        parts.push(overlaySub.text);
      }
    }
    return parts.join(" · ") || "未分类";
  };

  const createLedger = (name: string, themeKey: ThemeKey) => {
    const id = `ledger-${nextId("ledgerMaxId")}`;
    const ledger: Ledger = { id, name, themeKey, archived: false };
    setLedgers((ls) => [...ls, ledger]);
    setCurrentLedgerIdState(id);
    void markDirty("ledgers", [id]);
    return ledger;
  };

  const updateLedger = (
    id: string,
    patch: Partial<Pick<Ledger, "name" | "themeKey" | "archived">>,
  ) => {
    setLedgers((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    void markDirty("ledgers", [id]);
  };

  const archiveLedger = (id: string) => {
    if (id === MAIN_LEDGER_ID) return;
    setLedgers((ls) =>
      ls.map((l) => (l.id === id ? { ...l, archived: true } : l)),
    );
    if (currentLedgerId === id) setCurrentLedgerIdState(MAIN_LEDGER_ID);
    void markDirty("ledgers", [id]);
  };

  const restoreLedger = (id: string) => {
    setLedgers((ls) =>
      ls.map((l) => (l.id === id ? { ...l, archived: false } : l)),
    );
    void markDirty("ledgers", [id]);
  };

  const deleteLedger = (id: string) => {
    if (id === MAIN_LEDGER_ID) return;
    const removedRecordIds = records
      .filter((r) => r.ledgerId === id)
      .map((r) => r.id);
    setLedgers((ls) => ls.filter((l) => l.id !== id));
    setRecords((rs) => {
      const removedIds = rs
        .filter((r) => r.ledgerId === id)
        .flatMap((r) => r.voucherIds || []);
      const next = rs.filter((r) => r.ledgerId !== id);
      if (removedIds.length) {
        const recordVoucherMap: Record<string, string[]> = {};
        next.forEach((r) => {
          recordVoucherMap[r.id] = r.voucherIds || [];
        });
        void unlinkVouchersIfUnreferenced(removedIds, { recordVoucherMap });
      }
      return next;
    });
    if (currentLedgerId === id) setCurrentLedgerIdState(MAIN_LEDGER_ID);
    void markDeleted("ledgers", [id]);
    if (removedRecordIds.length) void markDeleted("records", removedRecordIds);
  };

  const exportData = () => snapshotExport();

  const importData = async (raw: unknown) => {
    const next = validateImport(raw);
    await replaceAllData(next);
    await pruneOrphanVouchers(await collectAllReferencedVoucherIds());
    const tags = next.exploreTags.map((t) => normalizeExploreTag(t));
    setExploreTags(tags);
    setRecords(
      sortRecord(
        next.records.map((r) =>
          splitOverlayExploreId(normalizeRecord(r), tags),
        ),
      ),
    );
    setIncomeTags(next.incomeTags.map((t) => ({ ...t })));
    setMainTags(normalizeMainTags(next.mainTags).map((tag) => ({ ...tag })));
    setLedgers(next.ledgers.map((l) => ({ ...l })));
    setCurrentLedgerIdState(next.meta.currentLedgerId || MAIN_LEDGER_ID);
    setTick((n) => n + 1);
    void markDirty(
      "records",
      next.records.map((r) => r.id),
    );
    void markDirty(
      "ledgers",
      next.ledgers.map((l) => l.id),
    );
    void markDirty(
      "mainTags",
      next.mainTags.map((t) => t.id),
    );
    void markDirty(
      "exploreTags",
      next.exploreTags.map((t) => t.id),
    );
    void markDirty(
      "incomeTags",
      next.incomeTags.map((t) => t.id),
    );
  };

  return {
    ready,
    records: ledgerRecords,
    allRecords: records,
    exploreTags,
    incomeTags,
    mainTags,
    ledgers,
    currentLedgerId,
    currentLedger,
    setCurrentLedgerId,
    createRecord,
    deleteRecord,
    updateRecord,
    findRecord,
    getAmount,
    filterDateRecord,
    filterLedgerRecord,
    categoryRecords,
    categoryComputerAmount,
    computerAmount,
    createExploreTag,
    createIncomeTag,
    deleteExploreTag,
    updateExploreTag,
    createMainTag,
    updateMainTag,
    deleteMainTag,
    findMainTag,
    findExploreTag,
    findIncomeTag,
    recordLabel,
    createLedger,
    updateLedger,
    archiveLedger,
    restoreLedger,
    deleteLedger,
    exportData,
    importData,
  };
};

export default useAppStore;
