import React, { FC, useEffect, useRef, useState } from "react";
import { Plus, X } from "components/icons";
import { compressImage, createVoucherId } from "lib/compressImage";
import { deleteVoucher, getVoucher, putVoucher } from "lib/db";
import { MAX_VOUCHERS_PER_RECORD } from "lib/types";
import { cn } from "lib/utils";

type Props = {
  value: string[];
  onChange: (ids: string[]) => void;
  readOnly?: boolean;
  className?: string;
};

const VoucherPicker: FC<Props> = ({
  value,
  onChange,
  readOnly = false,
  className,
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
    await deleteVoucher(id);
    onChange(value.filter((item) => item !== id));
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>凭证图片（最多 {MAX_VOUCHERS_PER_RECORD} 张）</span>
        {busy ? <span>压缩中…</span> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {value.map((id) => (
          <div key={id} className="relative h-16 w-16 overflow-hidden rounded-xl border border-border bg-card">
            <button
              type="button"
              className="h-full w-full"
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
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted shadow-sm"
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
            className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border border-dashed border-border text-muted"
            onClick={() => inputRef.current?.click()}
          >
            <Plus className="h-4 w-4" />
            <span className="mt-0.5 text-[10px]">添加</span>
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
