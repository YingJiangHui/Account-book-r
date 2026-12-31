import React, {
  FC,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dayjs from "dayjs";
import { Button } from "components/ui/button";
import { ImageIcon, RotateCcw, RotateCw } from "components/icons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "components/ui/alert-dialog";
import { compressImage, createVoucherId } from "lib/compressImage";
import { putVoucher, unlinkVouchersIfUnreferenced } from "lib/db";
import { uploadVoucherIfLoggedIn } from "lib/vouchers";
import { moneyAdd, moneyFormat, moneyRound, moneySum } from "lib/money";
import {
  DRAFT_HISTORY_LIMIT,
  LlmDraftHistory,
  LlmDraftItem,
  applyDraftDisplayedNote,
  batchHasShortNote,
  collectDraftVoucherIds,
  createDraftClientKey,
  isBatchNoteSimplified,
  joinDraftNotes,
  normalizeDraftHistory,
  normalizeDraftItem,
  toggleBatchNoteSimplified,
} from "lib/llmDraft";
import {
  MAX_VOUCHERS_PER_RECORD,
  VOUCHER_LIMIT_HINT,
  normalizeVoucherIds,
} from "lib/types";
import { cn } from "lib/utils";
import Context from "contexts/context";
import VoucherPicker from "component/KeepAccounts/components/VoucherPicker";
import KeepAccounts from "component/KeepAccounts/KeepAccounts";
import SwipeToDelete from "component/common/SwipeToDelete";

const OCR_ATTACH_HINT = "已同步关联凭证，可点击撤销此操作";

export type DraftHistoryState = {
  past: LlmDraftHistory;
  future: LlmDraftHistory;
};

export type BookkeepingDraftWorkbenchProps = {
  items: LlmDraftItem[];
  past?: LlmDraftHistory;
  future?: LlmDraftHistory;
  onChange: (items: LlmDraftItem[], history: DraftHistoryState) => void;
  onSubmit: (items: LlmDraftItem[]) => Promise<void> | void;
  onDiscard?: () => Promise<void> | void;
  submitting?: boolean;
  errorsByClientKey?: Record<string, string>;
  className?: string;
  /** 紧凑模式（对话卡片内） */
  compact?: boolean;
  /** OCR 截图落库后的凭证 id，由工作台单独挂上并可撤销 */
  autoAttachVoucherId?: string;
  onAutoAttachConsumed?: () => void;
};

function cloneItems(items: LlmDraftItem[]): LlmDraftItem[] {
  return items.map((item) => normalizeDraftItem({ ...item }));
}

function cloneHistory(history: LlmDraftHistory | undefined): LlmDraftHistory {
  return normalizeDraftHistory(history || []);
}

function stackPast(
  past: LlmDraftHistory,
  snapshot: LlmDraftItem[],
): LlmDraftHistory {
  const stacked = [...past, cloneItems(snapshot)];
  return stacked.length > DRAFT_HISTORY_LIMIT
    ? stacked.slice(stacked.length - DRAFT_HISTORY_LIMIT)
    : stacked;
}

function draftToRecord(item: LlmDraftItem, ledgerId: string): RecordItem {
  return {
    id: item.localRecordId || item.clientKey,
    category: item.category,
    base: item.base,
    exploreId: item.exploreId,
    overlayExploreId: item.overlayExploreId,
    incomeTagId: item.incomeTagId,
    amount: moneyRound(item.amount),
    note: item.note,
    createAt: item.createAt,
    ledgerId,
    voucherIds: item.voucherIds || [],
  };
}

function recordToDraft(record: RecordItem, prev: LlmDraftItem): LlmDraftItem {
  return normalizeDraftItem({
    ...prev,
    ...applyDraftDisplayedNote(prev, record.note || ""),
    category: record.category,
    base: record.base,
    exploreId: record.exploreId,
    overlayExploreId: record.overlayExploreId,
    incomeTagId: record.incomeTagId,
    amount: moneyRound(record.amount),
    createAt: record.createAt,
    voucherIds: record.voucherIds || [],
  });
}

function voucherCount(item: LlmDraftItem): number {
  return normalizeVoucherIds(item.voucherIds).length;
}

const BookkeepingDraftWorkbench: FC<BookkeepingDraftWorkbenchProps> = ({
  items,
  past: initialPast,
  future: initialFuture,
  onChange,
  onSubmit,
  onDiscard,
  submitting = false,
  errorsByClientKey = {},
  className,
  compact = false,
  autoAttachVoucherId,
  onAutoAttachConsumed,
}) => {
  const { recordLabel, currentLedgerId } = useContext(Context);
  const [selected, setSelected] = useState<string[]>([]);
  const voucherInputRef = useRef<HTMLInputElement>(null);
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [past, setPast] = useState<LlmDraftHistory>(() =>
    cloneHistory(initialPast),
  );
  const [future, setFuture] = useState<LlmDraftHistory>(() =>
    cloneHistory(initialFuture),
  );
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [ocrAttachHint, setOcrAttachHint] = useState(false);
  const autoAttachDoneRef = useRef<string | null>(null);
  const seenVoucherIdsRef = useRef<Set<string>>(new Set());
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const pastRef = useRef(past);
  pastRef.current = past;
  const futureRef = useRef(future);
  futureRef.current = future;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onAutoAttachConsumedRef = useRef(onAutoAttachConsumed);
  onAutoAttachConsumedRef.current = onAutoAttachConsumed;

  useEffect(() => {
    const nextPast = cloneHistory(initialPast);
    const nextFuture = cloneHistory(initialFuture);
    if (
      !nextPast.length &&
      !nextFuture.length &&
      (pastRef.current.length || futureRef.current.length)
    ) {
      setPast([]);
      setFuture([]);
    }
  }, [initialFuture, initialPast]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedItems = useMemo(
    () => items.filter((item) => selectedSet.has(item.clientKey)),
    [items, selectedSet],
  );
  const canMerge = selectedItems.length >= 2;
  const canAttachVoucher = selectedItems.length >= 1;
  const canDeleteSelected = selectedItems.length >= 1;
  const canSimplify = batchHasShortNote(items);
  const noteSimplified = isBatchNoteSimplified(items);
  const expenseTotal = useMemo(
    () =>
      moneySum(
        items
          .filter((item) => item.category !== "+")
          .map((item) => item.amount),
      ),
    [items],
  );
  const incomeTotal = useMemo(
    () =>
      moneySum(
        items
          .filter((item) => item.category === "+")
          .map((item) => item.amount),
      ),
    [items],
  );
  const editingItem =
    items.find((item) => item.clientKey === editingKey) || null;

  const commit = (
    nextItems: LlmDraftItem[],
    nextPast: LlmDraftHistory,
    nextFuture: LlmDraftHistory,
  ) => {
    setPast(nextPast);
    setFuture(nextFuture);
    onChange(nextItems, { past: nextPast, future: nextFuture });
  };

  const applyChange = (next: LlmDraftItem[]) => {
    commit(next, stackPast(past, itemsRef.current), []);
  };

  const onUndo = () => {
    if (!past.length || submitting) return;
    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const stackedFuture = [cloneItems(items), ...future];
    const nextFuture =
      stackedFuture.length > DRAFT_HISTORY_LIMIT
        ? stackedFuture.slice(0, DRAFT_HISTORY_LIMIT)
        : stackedFuture;
    commit(cloneItems(previous), nextPast, nextFuture);
    setSelected((keys) =>
      keys.filter((key) => previous.some((item) => item.clientKey === key)),
    );
  };

  const onRedo = () => {
    if (!future.length || submitting) return;
    const next = future[0];
    const nextFuture = future.slice(1);
    const nextPast = stackPast(past, items);
    commit(cloneItems(next), nextPast, nextFuture);
    setSelected((keys) =>
      keys.filter((key) => next.some((item) => item.clientKey === key)),
    );
  };

  const toggle = (clientKey: string) => {
    setSelected((prev) =>
      prev.includes(clientKey)
        ? prev.filter((k) => k !== clientKey)
        : [...prev, clientKey],
    );
  };

  const toggleAll = () => {
    if (selected.length === items.length) {
      setSelected([]);
      return;
    }
    setSelected(items.map((item) => item.clientKey));
  };

  const onMerge = () => {
    if (!canMerge) return;
    const amount = moneyRound(
      selectedItems.reduce((sum, item) => moneyAdd(sum, item.amount), 0),
    );
    const originalNote = joinDraftNotes(
      selectedItems.map((item) => item.originalNote || item.note),
    );
    const shortNote = joinDraftNotes(
      selectedItems.map((item) => item.shortNote),
    );
    const mergedSimplified =
      Boolean(shortNote) && isBatchNoteSimplified(selectedItems);
    const note = mergedSimplified ? shortNote : originalNote;
    const times = selectedItems
      .map((item) => item.createAt)
      .filter(Boolean)
      .sort();
    const createAt = times[0] || selectedItems[0].createAt || "";
    const category = selectedItems.every((item) => item.category === "+")
      ? "+"
      : selectedItems[0].category;
    const voucherIds = normalizeVoucherIds(
      selectedItems.flatMap((item) => item.voucherIds || []),
    );
    const merged = normalizeDraftItem({
      clientKey: createDraftClientKey(),
      amount,
      note,
      originalNote,
      shortNote,
      noteSimplified: mergedSimplified,
      createAt,
      category,
      base: selectedItems[0].base || "",
      exploreId: selectedItems[0].exploreId || "",
      overlayExploreId: selectedItems[0].overlayExploreId || "",
      incomeTagId: selectedItems[0].incomeTagId || "",
      voucherIds,
      suggestedMainTag: selectedItems[0].suggestedMainTag || "",
      localRecordId: undefined,
      lastError: undefined,
    });
    const drop = new Set(selectedItems.map((item) => item.clientKey));
    applyChange([...items.filter((item) => !drop.has(item.clientKey)), merged]);
    setSelected([]);
  };

  const onAttachVoucher = async (files: FileList | null) => {
    if (!files?.length || !canAttachVoucher) return;
    const hasSlot = selectedItems.some(
      (item) => voucherCount(item) < MAX_VOUCHERS_PER_RECORD,
    );
    if (!hasSlot) {
      window.alert(VOUCHER_LIMIT_HINT);
      if (voucherInputRef.current) voucherInputRef.current.value = "";
      return;
    }
    setVoucherBusy(true);
    try {
      const file = Array.from(files).find((f) => f.type.startsWith("image/"));
      if (!file) return;
      const blob = await compressImage(file);
      const voucherId = createVoucherId();
      await putVoucher(voucherId, blob);
      await uploadVoucherIfLoggedIn(voucherId, blob);
      const next = items.map((item) => {
        if (!selectedSet.has(item.clientKey)) return item;
        if (voucherCount(item) >= MAX_VOUCHERS_PER_RECORD) return item;
        const voucherIds = normalizeVoucherIds([
          ...(item.voucherIds || []),
          voucherId,
        ]);
        return normalizeDraftItem({ ...item, voucherIds });
      });
      applyChange(next);
      setSelected([]);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "上传凭证失败");
      throw error;
    } finally {
      setVoucherBusy(false);
      if (voucherInputRef.current) voucherInputRef.current.value = "";
    }
  };

  const onRemoveItem = (clientKey: string) => {
    applyChange(items.filter((item) => item.clientKey !== clientKey));
    setSelected((prev) => prev.filter((k) => k !== clientKey));
  };

  const onRemoveSelected = () => {
    if (!canDeleteSelected || submitting) return;
    const drop = new Set(selected);
    applyChange(items.filter((item) => !drop.has(item.clientKey)));
    setSelected([]);
  };

  const onSaveEdit = (nextItem: LlmDraftItem) => {
    applyChange(
      items.map((item) =>
        item.clientKey === nextItem.clientKey
          ? normalizeDraftItem({ ...nextItem })
          : item,
      ),
    );
  };

  useEffect(() => {
    const voucherId = autoAttachVoucherId;
    if (!voucherId || submitting) return;
    if (autoAttachDoneRef.current === voucherId) return;
    const current = itemsRef.current;
    if (!current.length) return;
    const already = current.every((item) =>
      normalizeVoucherIds(item.voucherIds).includes(voucherId),
    );
    autoAttachDoneRef.current = voucherId;
    if (!already) {
      const next = current.map((item) => {
        if (voucherCount(item) >= MAX_VOUCHERS_PER_RECORD) {
          return normalizeDraftItem({ ...item });
        }
        return normalizeDraftItem({
          ...item,
          voucherIds: normalizeVoucherIds([
            ...(item.voucherIds || []),
            voucherId,
          ]),
        });
      });
      const nextPast = stackPast(pastRef.current, current);
      setPast(nextPast);
      setFuture([]);
      onChangeRef.current(next, { past: nextPast, future: [] });
      setOcrAttachHint(true);
    }
    onAutoAttachConsumedRef.current?.();
  }, [autoAttachVoucherId, submitting]);

  useEffect(() => {
    const historyItems = [...past.flat(), ...future.flat(), ...items];
    const keep = collectDraftVoucherIds(historyItems);
    keep.forEach((id) => seenVoucherIdsRef.current.add(id));
    const keepSet = new Set(keep);
    const drop = Array.from(seenVoucherIdsRef.current).filter(
      (id) => !keepSet.has(id),
    );
    if (!drop.length) return;
    void (async () => {
      await unlinkVouchersIfUnreferenced(drop, {
        extraKeepIds: keep,
        draftItems: historyItems,
      });
      drop.forEach((id) => seenVoucherIdsRef.current.delete(id));
    })();
  }, [future, items, past]);

  useEffect(() => {
    const seen = seenVoucherIdsRef.current;
    return () => {
      const drop = Array.from(seen);
      if (!drop.length) return;
      void unlinkVouchersIfUnreferenced(drop);
    };
  }, []);

  const showOcrHint =
    ocrAttachHint &&
    Boolean(autoAttachDoneRef.current) &&
    items.some((item) =>
      normalizeVoucherIds(item.voucherIds).includes(
        autoAttachDoneRef.current || "",
      ),
    );

  return (
    <div
      className={cn(
        "rounded-2xl border border-solid border-border bg-card text-foreground",
        compact ? "p-3" : "p-4",
        className,
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">识别结果</div>
          <div className="text-xs text-muted">
            共 {items.length} 条，勾选后可合并或共用凭证
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={toggleAll}
            disabled={!items.length || submitting}
          >
            {selected.length === items.length && items.length
              ? "取消全选"
              : "全选"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="px-2"
            aria-label="撤销"
            disabled={!past.length || submitting}
            onClick={onUndo}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="px-2"
            aria-label="重做"
            disabled={!future.length || submitting}
            onClick={onRedo}
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!canMerge || submitting}
          onClick={onMerge}
        >
          合并
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!canAttachVoucher || submitting || voucherBusy}
          onClick={() => {
            const hasSlot = selectedItems.some(
              (item) => voucherCount(item) < MAX_VOUCHERS_PER_RECORD,
            );
            if (!hasSlot) {
              window.alert(VOUCHER_LIMIT_HINT);
              return;
            }
            voucherInputRef.current?.click();
          }}
        >
          <ImageIcon className="mr-1 h-3.5 w-3.5" />
          {voucherBusy ? "上传中…" : "凭证"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-danger hover:bg-transparent hover:text-danger"
          disabled={!canDeleteSelected || submitting}
          onClick={onRemoveSelected}
        >
          删除
        </Button>
        <Button
          type="button"
          size="sm"
          variant={noteSimplified ? "default" : "secondary"}
          disabled={!canSimplify || submitting}
          onClick={() => applyChange(toggleBatchNoteSimplified(items))}
        >
          简化备注
        </Button>
        <input
          ref={voucherInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onAttachVoucher(e.target.files)}
        />
      </div>

      {showOcrHint ? (
        <div className="mb-3 rounded-xl bg-primary-soft px-3 py-2 text-xs text-foreground">
          {OCR_ATTACH_HINT}
        </div>
      ) : null}

      <div className="max-h-[70vh] space-y-2 overflow-auto px-2 py-2">
        {items.map((item) => {
          const err = errorsByClientKey[item.clientKey] || item.lastError || "";
          const checked = selectedSet.has(item.clientKey);
          const tagText = recordLabel({
            id: item.localRecordId || item.clientKey,
            category: item.category,
            base: item.base,
            exploreId: item.exploreId,
            overlayExploreId: item.overlayExploreId,
            incomeTagId: item.incomeTagId,
            amount: item.amount,
            note: item.note,
            createAt: item.createAt,
            ledgerId: "",
            voucherIds: item.voucherIds || [],
          });
          return (
            <SwipeToDelete
              key={item.clientKey}
              className={cn(
                "rounded-xl border border-solid",
                err ? "border-red-400" : "border-[#d4cbb8]",
                checked && !err ? "border-[var(--theme-color,#9a7b1a)]" : "",
              )}
              contentClassName={cn("bg-card p-2", err ? "bg-red-50/40" : "")}
              disabled={submitting}
              deleteAriaLabel="移除该条"
              onDelete={() => onRemoveItem(item.clientKey)}
            >
              <div className="flex items-start gap-2">
                <label className="flex h-6 shrink-0 items-center">
                  <input
                    type="checkbox"
                    className="shrink-0"
                    checked={checked}
                    disabled={submitting}
                    onChange={() => toggle(item.clientKey)}
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex h-6 items-center justify-between gap-2">
                    <div className="min-w-0 truncate text-sm font-medium leading-6">
                      {item.note || "未填备注"}
                    </div>
                    <div className="shrink-0 text-base font-semibold leading-6">
                      {item.category === "+" ? "+" : "-"}
                      {moneyFormat(item.amount)}
                    </div>
                  </div>
                  <div className="mt-0.5 flex h-6 items-center justify-between gap-2 text-xs text-muted">
                    <div className="flex min-w-0 items-center gap-x-2">
                      <span className="shrink-0 leading-6">
                        {item.createAt
                          ? dayjs(item.createAt).format("MM-DD HH:mm")
                          : "未填时间"}
                      </span>
                      <span className="truncate leading-6">{tagText}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 shrink-0 px-2 text-xs"
                      disabled={submitting}
                      onClick={() => setEditingKey(item.clientKey)}
                    >
                      编辑
                    </Button>
                  </div>
                  {item.voucherIds?.length ? (
                    <div className="mt-1">
                      <VoucherPicker
                        compact
                        unlinkOnRemove={false}
                        value={item.voucherIds}
                        readOnly
                        onChange={() => undefined}
                      />
                    </div>
                  ) : null}
                  {err ? (
                    <div className="mt-1 text-xs text-red-600">失败：{err}</div>
                  ) : null}
                </div>
              </div>
            </SwipeToDelete>
          );
        })}
        {!items.length ? (
          <div className="py-6 text-center text-sm text-muted">暂无条目</div>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <ol className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted">
          <li className="whitespace-nowrap">
            总支出￥{moneyFormat(expenseTotal, true)}
          </li>
          <li className="whitespace-nowrap">
            总收入￥{moneyFormat(incomeTotal, true)}
          </li>
        </ol>
        <div className="flex shrink-0 gap-2">
          {onDiscard ? (
            <Button
              type="button"
              variant="danger"
              disabled={!items.length || submitting}
              onClick={() => setDiscardOpen(true)}
            >
              作废
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={!items.length || submitting}
            onClick={() => setSubmitOpen(true)}
          >
            {submitting ? "提交中…" : "提交记账"}
          </Button>
        </div>
      </div>

      <KeepAccounts
        mode="draft"
        show={Boolean(editingItem) && !submitting}
        defaultRecord={
          editingItem ? draftToRecord(editingItem, currentLedgerId) : undefined
        }
        isVisible={(visible) => {
          if (!visible) setEditingKey(null);
        }}
        ensure={(record) => {
          if (!editingItem) return;
          onSaveEdit(recordToDraft(record, editingItem));
        }}
      />

      <AlertDialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>提交本批记账</AlertDialogTitle>
            <AlertDialogDescription>
              确认提交本批 {items.length} 条记账？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSubmitOpen(false)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setSubmitOpen(false);
                void onSubmit(items);
              }}
            >
              确认提交
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>作废本批草稿</AlertDialogTitle>
            <AlertDialogDescription>
              确认作废本批识别结果？作废后不可从本批恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDiscardOpen(false)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setDiscardOpen(false);
                void onDiscard?.();
              }}
            >
              确认作废
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BookkeepingDraftWorkbench;
