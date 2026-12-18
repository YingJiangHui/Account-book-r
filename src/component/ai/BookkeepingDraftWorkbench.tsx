import React, { FC, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { ImageIcon } from "components/icons";
import { compressImage, createVoucherId } from "lib/compressImage";
import { putVoucher } from "lib/db";
import { moneyAdd, moneyFormat, moneyRound } from "lib/money";
import {
  LlmDraftItem,
  createDraftClientKey,
  normalizeDraftItem,
} from "lib/llmDraft";
import { MAX_VOUCHERS_PER_RECORD, normalizeVoucherIds } from "lib/types";
import { cn } from "lib/utils";
import VoucherPicker from "component/KeepAccounts/components/VoucherPicker";

export type BookkeepingDraftWorkbenchProps = {
  items: LlmDraftItem[];
  onChange: (items: LlmDraftItem[]) => void;
  onSubmit: (items: LlmDraftItem[]) => Promise<void> | void;
  submitting?: boolean;
  errorsByClientKey?: Record<string, string>;
  className?: string;
  /** 紧凑模式（对话卡片内） */
  compact?: boolean;
};

const BookkeepingDraftWorkbench: FC<BookkeepingDraftWorkbenchProps> = ({
  items,
  onChange,
  onSubmit,
  submitting = false,
  errorsByClientKey = {},
  className,
  compact = false,
}) => {
  const [selected, setSelected] = useState<string[]>([]);
  const voucherInputRef = useRef<HTMLInputElement>(null);
  const [voucherBusy, setVoucherBusy] = useState(false);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedItems = useMemo(
    () => items.filter((item) => selectedSet.has(item.clientKey)),
    [items, selectedSet],
  );
  const canMerge = selectedItems.length >= 2;
  const canAttachVoucher = selectedItems.length >= 1;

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

  const patchItem = (clientKey: string, patch: Partial<LlmDraftItem>) => {
    onChange(
      items.map((item) =>
        item.clientKey === clientKey
          ? normalizeDraftItem({ ...item, ...patch, clientKey })
          : item,
      ),
    );
  };

  const onMerge = () => {
    if (!canMerge) return;
    const amount = moneyRound(
      selectedItems.reduce((sum, item) => moneyAdd(sum, item.amount), 0),
    );
    const notes = selectedItems
      .map((item) => item.note.trim())
      .filter(Boolean);
    const note = Array.from(new Set(notes)).join("；");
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
    const next = [
      ...items.filter((item) => !drop.has(item.clientKey)),
      merged,
    ];
    onChange(next);
    setSelected([]);
  };

  const onAttachVoucher = async (files: FileList | null) => {
    if (!files?.length || !canAttachVoucher) return;
    setVoucherBusy(true);
    try {
      const file = Array.from(files).find((f) => f.type.startsWith("image/"));
      if (!file) return;
      const blob = await compressImage(file);
      const voucherId = createVoucherId();
      await putVoucher(voucherId, blob);
      const next = items.map((item) => {
        if (!selectedSet.has(item.clientKey)) return item;
        const voucherIds = normalizeVoucherIds([
          ...(item.voucherIds || []),
          voucherId,
        ]);
        if (voucherIds.length > MAX_VOUCHERS_PER_RECORD) {
          return normalizeDraftItem({
            ...item,
            voucherIds: voucherIds.slice(0, MAX_VOUCHERS_PER_RECORD),
          });
        }
        return normalizeDraftItem({ ...item, voucherIds });
      });
      onChange(next);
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
    onChange(items.filter((item) => item.clientKey !== clientKey));
    setSelected((prev) => prev.filter((k) => k !== clientKey));
  };

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card text-foreground",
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
          onClick={() => voucherInputRef.current?.click()}
        >
          <ImageIcon className="mr-1 h-3.5 w-3.5" />
          {voucherBusy ? "上传中…" : "上传凭证"}
        </Button>
        <input
          ref={voucherInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onAttachVoucher(e.target.files)}
        />
      </div>

      <div className={cn("space-y-3", compact ? "max-h-72 overflow-auto" : "")}>
        {items.map((item) => {
          const err =
            errorsByClientKey[item.clientKey] || item.lastError || "";
          const checked = selectedSet.has(item.clientKey);
          return (
            <div
              key={item.clientKey}
              className={cn(
                "rounded-xl border p-3",
                err ? "border-red-300 bg-red-50/40" : "border-border",
                checked ? "ring-1 ring-[var(--theme-color,#9a7b1a)]" : "",
              )}
            >
              <div className="mb-2 flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  disabled={submitting}
                  onChange={() => toggle(item.clientKey)}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <select
                      className="h-9 rounded-lg border border-border bg-background px-2 text-sm"
                      value={item.category}
                      disabled={submitting}
                      onChange={(e) =>
                        patchItem(item.clientKey, {
                          category: e.target.value === "+" ? "+" : "-",
                        })
                      }
                    >
                      <option value="-">支出</option>
                      <option value="+">收入</option>
                    </select>
                    <Input
                      className="h-9 w-28"
                      inputMode="decimal"
                      value={String(item.amount)}
                      disabled={submitting}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        patchItem(item.clientKey, {
                          amount: Number.isFinite(n) ? n : 0,
                        });
                      }}
                    />
                    <Input
                      className="h-9 min-w-[9rem] flex-1"
                      type="datetime-local"
                      value={
                        item.createAt
                          ? dayjs(item.createAt).format("YYYY-MM-DDTHH:mm")
                          : ""
                      }
                      disabled={submitting}
                      onChange={(e) =>
                        patchItem(item.clientKey, {
                          createAt: e.target.value
                            ? dayjs(e.target.value).format(
                                "YYYY-MM-DDTHH:mm:ss",
                              )
                            : "",
                        })
                      }
                    />
                  </div>
                  <Input
                    className="h-9"
                    placeholder="备注"
                    value={item.note}
                    disabled={submitting}
                    onChange={(e) =>
                      patchItem(item.clientKey, { note: e.target.value })
                    }
                  />
                  {item.suggestedMainTag ? (
                    <div className="text-xs text-muted">
                      建议标签：{item.suggestedMainTag}
                      <span className="ml-2">
                        金额 {moneyFormat(item.amount)}
                      </span>
                    </div>
                  ) : null}
                  <VoucherPicker
                    compact
                    unlinkOnRemove={false}
                    value={item.voucherIds || []}
                    readOnly={submitting}
                    onChange={(voucherIds) =>
                      patchItem(item.clientKey, { voucherIds })
                    }
                  />
                  {err ? (
                    <div className="text-xs text-red-600">失败：{err}</div>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={submitting}
                  onClick={() => onRemoveItem(item.clientKey)}
                >
                  移除
                </Button>
              </div>
            </div>
          );
        })}
        {!items.length ? (
          <div className="py-6 text-center text-sm text-muted">暂无条目</div>
        ) : null}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <Button
          type="button"
          disabled={!items.length || submitting}
          onClick={() => void onSubmit(items)}
        >
          {submitting ? "提交中…" : "提交记账"}
        </Button>
      </div>
    </div>
  );
};

export default BookkeepingDraftWorkbench;
