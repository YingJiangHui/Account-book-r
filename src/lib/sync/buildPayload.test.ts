import { buildSyncPushFromAppData } from "./buildPayload";
import type { SyncLocalState } from "./localState";
import type { AppData } from "lib/types";

const createEmptySyncState = (): SyncLocalState => ({
  hasPushedOnce: false,
  lastPulledAt: null,
  dirty: {
    records: [],
    ledgers: [],
    mainTags: [],
    exploreTags: [],
    incomeTags: [],
    vouchers: [],
  },
  tombstones: [],
  uploadedVoucherIds: [],
});

const sample: AppData = {
  version: 2,
  records: [
    {
      id: "r1",
      category: "-",
      base: "食",
      exploreId: "",
      overlayExploreId: "",
      incomeTagId: "",
      amount: 12.5,
      note: "午饭",
      createAt: "2026-12-22T12:00:00",
      ledgerId: "main",
      voucherIds: ["v1"],
    },
  ],
  ledgers: [{ id: "main", name: "账簿", themeKey: "gold", archived: false }],
  exploreTags: [],
  incomeTags: [],
  mainTags: [{ id: "食", name: "食" }],
  meta: {
    recordMaxId: 0,
    exploreTagMaxId: 0,
    incomeTagMaxId: 0,
    ledgerMaxId: 0,
    mainTagMaxId: 0,
    currentLedgerId: "main",
  },
};

describe("buildSyncPushFromAppData", () => {
  it("pushes tombstones for deleted records", () => {
    const state = createEmptySyncState();
    state.hasPushedOnce = true;
    state.tombstones = [
      { collection: "records", id: "gone", deletedAt: "2026-12-30T01:00:00Z" },
    ];
    const body = buildSyncPushFromAppData(sample, state);
    expect(body.records).toEqual([
      {
        id: "gone",
        deletedAt: "2026-12-30T01:00:00Z",
        updatedAt: "2026-12-30T01:00:00Z",
      },
    ]);
  });

  it("only pushes dirty records after the first sync", () => {
    const state = createEmptySyncState();
    state.hasPushedOnce = true;
    state.dirty.records = ["r1"];
    const body = buildSyncPushFromAppData(sample, state);
    expect((body.records || []).map((item: any) => item.id)).toEqual(["r1"]);
    expect((body.ledgers || []).length).toBe(0);
  });
});
