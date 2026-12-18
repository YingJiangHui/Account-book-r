import React, { FC, useEffect, useRef, useState } from "react";
import { ImageIcon, Plus, X } from "components/icons";
import { compressImage, createVoucherId } from "lib/compressImage";
import { getVoucher, putVoucher, unlinkVouchersIfUnreferenced } from "lib/db";
import { MAX_VOUCHERS_PER_RECORD } from "lib/types";
import { cn } from "lib/utils";

type Props = {
  value: string[];
  onChange: (ids: string[]) => void;
  readOnly?: boolean;
  className?: string;
  /** 紧凑行内模式，用于记账弹层 */
  compact?: boolean;
  /**
   * 是否在移除时按引用计数解绑 Blob。
   * 草稿 Workbench 等需自行在整表 onChange 后解绑时设为 false。
   */
  unlinkOnRemove?: boolean;
};

const VoucherPicker: FC<Props> = ({
  value,
  onChange,
  readOnly = false,
  className,
  compact = false,
  unlinkOnRemove = true,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const load = async () => {
      const next: Record<string, string> = {};
      for (const id of value) {
        const blob = await getVoucher(id);
        if (!blob || cancelled) continue;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        next[id] = url;
      }
      if (!cancelled) setPreviews(next);
    };
    void load();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [value]);

  const onPick = async (files: FileList | null) => {
    if (!files || !files.length || readOnly) return;
    const remain = MAX_VOUCHERS_PER_RECORD - value.length;
    if (remain <= 0) {
      window.alert(`最多上传 ${MAX_VOUCHERS_PER_RECORD} 张凭证`);
      return;
    }
    setBusy(true);
    try {
      const nextIds = [...value];
      const list = Array.from(files)
        .filter((file) => file.type.startsWith("image/"))
        .slice(0, remain);
      for (const file of list) {
        const blob = await compressImage(file);
        const id = createVoucherId();
        await putVoucher(id, blob);
        nextIds.push(id);
      }
      onChange(nextIds);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "上传失败");
      throw error;
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onRemove = async (id: string) => {
    if (readOnly) return;
    const next = value.filter((item) => item !== id);
    onChange(next);
    if (unlinkOnRemove) {
      // 解绑：仅当 records/草稿均无引用时再删 Blob（共用凭证安全）
      await unlinkVouchersIfUnreferenced([id], { extraKeepIds: next });
    }
  };

  const thumbClass = compact ? "h-9 w-9" : "h-16 w-16";

  return (
    <div className={cn(compact ? "space-y-0" : "space-y-2", className)}>
      {!compact ? (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>凭证图片（最多 {MAX_VOUCHERS_PER_RECORD} 张）</span>
          {busy ? <span>压缩中…</span> : null}
        </div>
      ) : null}
      <div
        className={cn(
          "flex flex-wrap items-start",
          compact ? "gap-1.5" : "gap-2",
          !readOnly ? "pr-1 pt-1" : "",
        )}
      >
        {compact && !readOnly && value.length === 0 ? (
          <span className="mr-0.5 inline-flex h-9 items-center gap-1 text-xs text-muted">
            <ImageIcon className="h-3.5 w-3.5" />
            {busy ? "…" : "凭证"}
          </span>
        ) : null}
        {value.map((id) => (
          <div key={id} className="relative shrink-0">
            <button
              type="button"
              className={cn(
                "block overflow-hidden rounded-lg border border-border bg-card",
                thumbClass,
              )}
              onClick={() => setPreviewId(id)}
            >
              {previews[id] ? (
                <img
                  src={previews[id]}
                  alt="凭证"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-[10px] text-muted">
                  …
                </span>
              )}
            </button>
            {!readOnly ? (
              <button
                type="button"
                aria-label="删除凭证"
                className="absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#5c5346]"
                style={{
                  border: "2px solid rgba(154, 123, 26, 0.8)",
                  boxShadow:
                    "0 2px 6px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.05)",
                }}
                onClick={() => void onRemove(id)}
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        ))}
        {!readOnly && value.length < MAX_VOUCHERS_PER_RECORD ? (
          <button
            type="button"
            disabled={busy}
            className={cn(
              "flex shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-border text-muted",
              thumbClass,
            )}
            onClick={() => inputRef.current?.click()}
          >
            <Plus className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
            {!compact ? <span className="mt-0.5 text-[10px]">添加</span> : null}
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void onPick(e.target.files)}
      />
      {previewId && previews[previewId] ? (
        <button
          type="button"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreviewId(null)}
        >
          <img
            src={previews[previewId]}
            alt="凭证预览"
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        </button>
      ) : null}
    </div>
  );
};

export default VoucherPicker;
