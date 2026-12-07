import {
  AppData,
  AppMeta,
  DEFAULT_EXPLORE_TAGS,
  DEFAULT_INCOME_TAGS,
  DEFAULT_MAIN_LEDGER,
  ExploreTag,
  IncomeTag,
  Ledger,
  MAIN_LEDGER_ID,
  RecordItem,
  BaseCategory,
  normalizeExploreTag,
  normalizeMainTags,
} from "./types";

const DB_NAME = "account-book";
const DB_VERSION = 1;
const STORE = "kv";

type LegacyTag = {
  id: number;
  icon: string;
  text: string;
  category: "-" | "+";
};

type LegacyRecord = {
  id: number;
  category: "-" | "+";
  tagIndex: number;
  amount: number;
  note: string;
  createAt: string;
};

let memory: AppData | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function idbGet<T>(key: string): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const store = tx.objectStore(STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      }),
  );
}

function idbSet(key: string, value: unknown): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
}

function createEmptyData(): AppData {
  return {
    version: 2,
    records: [],
    ledgers: [{ ...DEFAULT_MAIN_LEDGER }],
    exploreTags: DEFAULT_EXPLORE_TAGS.map((t) => ({ ...t })),
    incomeTags: DEFAULT_INCOME_TAGS.map((t) => ({ ...t })),
    mainTags: normalizeMainTags(undefined),
    meta: {
      recordMaxId: 0,
      exploreTagMaxId: DEFAULT_EXPLORE_TAGS.length,
      incomeTagMaxId: DEFAULT_INCOME_TAGS.length,
      ledgerMaxId: 0,
      mainTagMaxId: 0,
      currentLedgerId: MAIN_LEDGER_ID,
    },
  };
}

const legacyBaseMap: Record<string, BaseCategory> = {
  服装美容: "衣",
  购物: "衣",
  住房: "住",
  生活缴费: "住",
  旅行: "行",
  医疗: "医",
  娱乐: "",
  学习: "",
  运动健身: "",
  薪水: "",
  转账: "",
  理财: "",
  宠物: "",
  其他: "",
  红包: "",
  奖金: "",
  退款: "",
};

const OLD_DEFAULT_TEXTS = [
  "服装美容",
  "娱乐",
  "学习",
  "医疗",
  "购物",
  "运动健身",
  "薪水",
  "住房",
  "生活缴费",
  "转账",
  "理财",
  "宠物",
  "其他",
  "旅行",
  "红包",
  "奖金",
  "退款",
];

function isOldDefaultTags(tags: LegacyTag[]): boolean {
  if (tags.length === 0) return true;
  const texts = tags.map((t) => t.text);
  return texts.every((t) => OLD_DEFAULT_TEXTS.includes(t));
}

function looksLikeSampleRecords(records: LegacyRecord[]): boolean {
  if (records.length === 0) return false;
  return records.every((r) => (r.createAt || "").startsWith("2020-"));
}

function migrateFromLocalStorage(): AppData {
  let tags: LegacyTag[] = [];
  let records: LegacyRecord[] = [];
  try {
    tags = JSON.parse(window.localStorage.getItem("tags") || "[]");
    records = JSON.parse(window.localStorage.getItem("record") || "[]");
  } catch {
    return createEmptyData();
  }

  if (isOldDefaultTags(tags) && looksLikeSampleRecords(records)) {
    return createEmptyData();
  }

  if (tags.length === 0 && records.length === 0) {
    return createEmptyData();
  }

  const data = createEmptyData();
  const tagById = new Map(tags.map((t) => [t.id, t]));
  let exploreSeq = data.meta.exploreTagMaxId;
  let incomeSeq = data.meta.incomeTagMaxId;
  const exploreByText = new Map(data.exploreTags.map((t) => [t.text, t.id]));
  const incomeByText = new Map(data.incomeTags.map((t) => [t.text, t.id]));

  const ensureExplore = (text: string) => {
    const existing = exploreByText.get(text);
    if (existing) return existing;
    exploreSeq += 1;
    const id = `explore-${exploreSeq}`;
    data.exploreTags.push({ id, text, parent: "其他" });
    exploreByText.set(text, id);
    return id;
  };

  const ensureIncome = (text: string) => {
    const existing = incomeByText.get(text);
    if (existing) return existing;
    incomeSeq += 1;
    const id = `income-${incomeSeq}`;
    data.incomeTags.push({ id, text });
    incomeByText.set(text, id);
    return id;
  };

  let maxRecordId = 0;
  data.records = records.map((r) => {
    maxRecordId = Math.max(maxRecordId, r.id || 0);
    const tag = tagById.get(r.tagIndex);
    if (r.category === "+") {
      const incomeTagId = tag ? ensureIncome(tag.text) : data.incomeTags[0].id;
      return {
        id: r.id,
        category: "+",
        base: "" as BaseCategory,
        exploreId: "",
        incomeTagId,
        amount: r.amount,
        note: r.note || "",
        createAt: r.createAt,
        ledgerId: MAIN_LEDGER_ID,
      };
    }

    let base: BaseCategory = "";
    let exploreId = "";
    if (tag) {
      const mapped = legacyBaseMap[tag.text];
      if (mapped) {
        base = mapped;
      } else {
        exploreId = ensureExplore(tag.text);
      }
    }

    return {
      id: r.id,
      category: "-",
      base,
      exploreId,
      incomeTagId: "",
      amount: r.amount,
      note: r.note || "",
      createAt: r.createAt,
      ledgerId: MAIN_LEDGER_ID,
    };
  });

  data.meta.recordMaxId = Math.max(
    maxRecordId,
    parseInt(window.localStorage.getItem("recordMaxId") || "0", 10) || 0,
  );
  data.meta.exploreTagMaxId = exploreSeq;
  data.meta.incomeTagMaxId = incomeSeq;
  return data;
}

async function persist(data: AppData): Promise<void> {
  await idbSet("appData", data);
}

/** 清理旧默认探索注入，补齐住/行默认子标签 */
function migrateExploreTagsV2(data: AppData): AppData {
  const OLD_SEEDED = new Set(["种菜", "制皂", "手工", "活动", "自我投资"]);
  const used = new Set(data.records.map((r) => r.exploreId).filter(Boolean));
  let tags = data.exploreTags
    .map((t) => normalizeExploreTag(t))
    .filter((t) => !(OLD_SEEDED.has(t.text) && !used.has(t.id)));

  let maxId = data.meta.exploreTagMaxId;
  const have = new Set(tags.map((t) => `${t.parent}:${t.text}`));
  for (const def of DEFAULT_EXPLORE_TAGS) {
    const key = `${def.parent}:${def.text}`;
    if (have.has(key)) continue;
    maxId += 1;
    tags = [...tags, { ...def, id: `explore-${maxId}` }];
    have.add(key);
  }

  const exploreTags = tags.map((tag) => normalizeExploreTag(tag));
  const records = data.records.map((record) => {
    const sub = record.exploreId
      ? exploreTags.find((tag) => tag.id === record.exploreId)
      : undefined;
    let base = record.base === "探索" ? "其他" : record.base;
    if (!base && sub) {
      base = sub.parent;
    }
    return { ...record, base };
  });

  return {
    ...data,
    exploreTags,
    records,
    mainTags: normalizeMainTags(data.mainTags),
    meta: {
      ...data.meta,
      exploreTagMaxId: Math.max(maxId, data.meta.exploreTagMaxId),
      mainTagMaxId:
        typeof data.meta.mainTagMaxId === "number" ? data.meta.mainTagMaxId : 0,
    },
  };
}

export async function initDb(): Promise<AppData> {
  const existing = await idbGet<AppData>("appData");
  if (existing && existing.version === 2 && Array.isArray(existing.records)) {
    memory = migrateExploreTagsV2({
      ...existing,
      records: existing.records.map((r) => ({ ...r })),
      ledgers: existing.ledgers.map((l) => ({ ...l })),
      exploreTags: existing.exploreTags.map((t) => normalizeExploreTag(t)),
      incomeTags: existing.incomeTags.map((t) => ({ ...t })),
      mainTags: normalizeMainTags(existing.mainTags),
      meta: { ...existing.meta },
    });
    await persist(memory);
    return memory;
  }

  const migrated = migrateFromLocalStorage();
  memory = migrated;
  await persist(migrated);
  return memory;
}

export function getData(): AppData {
  if (!memory) {
    throw new Error("Database has not been initialized");
  }
  return memory;
}

export async function saveData(next: AppData): Promise<void> {
  memory = {
    ...next,
    records: next.records.map((r) => ({ ...r })),
    ledgers: next.ledgers.map((l) => ({ ...l })),
    exploreTags: next.exploreTags.map((t) => normalizeExploreTag(t)),
    incomeTags: next.incomeTags.map((t) => ({ ...t })),
    mainTags: normalizeMainTags(next.mainTags),
    meta: { ...next.meta },
  };
  await persist(memory);
}

export async function replaceAllData(next: AppData): Promise<void> {
  await saveData(next);
}

export function nextId(
  kind: keyof Pick<
    AppMeta,
    | "recordMaxId"
    | "exploreTagMaxId"
    | "incomeTagMaxId"
    | "ledgerMaxId"
    | "mainTagMaxId"
  >,
): number {
  const data = getData();
  data.meta[kind] += 1;
  return data.meta[kind];
}

export function snapshotExport(): AppData {
  const data = getData();
  return {
    version: 2,
    records: data.records.map((r) => ({ ...r })),
    ledgers: data.ledgers.map((l) => ({ ...l })),
    exploreTags: data.exploreTags.map((t) => normalizeExploreTag(t)),
    incomeTags: data.incomeTags.map((t) => ({ ...t })),
    mainTags: normalizeMainTags(data.mainTags),
    meta: { ...data.meta },
  };
}

export function validateImport(raw: unknown): AppData {
  if (!raw || typeof raw !== "object") {
    throw new Error("文件格式无效");
  }
  const data = raw as Partial<AppData>;
  if (data.version !== 2) {
    throw new Error("缺少 version: 2");
  }
  if (
    !Array.isArray(data.records) ||
    !Array.isArray(data.ledgers) ||
    !Array.isArray(data.exploreTags) ||
    !Array.isArray(data.incomeTags) ||
    !data.meta
  ) {
    throw new Error("缺少必要字段");
  }
  for (const r of data.records) {
    if (
      typeof r.id !== "number" ||
      (r.category !== "+" && r.category !== "-") ||
      typeof r.amount !== "number"
    ) {
      throw new Error("账单字段无效");
    }
    if (typeof r.ledgerId !== "string" || typeof r.createAt !== "string") {
      throw new Error("账单字段无效");
    }
  }
  for (const l of data.ledgers) {
    if (typeof l.id !== "string" || typeof l.name !== "string") {
      throw new Error("账本字段无效");
    }
  }
  return {
    version: 2,
    records: data.records.map((r) => ({ ...r })),
    ledgers: data.ledgers.map((l) => ({ ...l })),
    exploreTags: data.exploreTags.map((t) =>
      normalizeExploreTag(t as ExploreTag),
    ),
    incomeTags: data.incomeTags.map((t) => ({ ...t })),
    mainTags: normalizeMainTags(data.mainTags),
    meta: {
      ...data.meta,
      mainTagMaxId:
        typeof data.meta.mainTagMaxId === "number" ? data.meta.mainTagMaxId : 0,
    },
  };
}
