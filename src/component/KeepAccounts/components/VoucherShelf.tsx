import React, { FC, useEffect, useMemo, useRef, useState } from "react";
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

const useVoucherPreviews = (ids: string[]) => {
  const key = useMemo(() => ids.join("|"), [ids]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const load = async () => {
      const next: Record<string, string> = {};
      for (const id of ids) {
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
    // ids 内容变化用 key 跟踪
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return previews;
};

const VoucherShelf: FC<Props> = ({
  value,
  onChange,
  readOnly = false,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef(0);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const previews = useVoucherPreviews(value);

  const canAdd = !readOnly && value.length < MAX_VOUCHERS_PER_RECORD;
  const remain = MAX_VOUCHERS_PER_RECORD - value.length;

  const uploadFiles = async (files: FileList | null) => {
    if (!files || !files.length || readOnly) return;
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
      if (nextIds.length > value.length) {
        setActiveIndex(Math.max(0, nextIds.length - 1));
      }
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
    const next = value.filter((item) => item !== id);
    onChange(next);
    setActiveIndex((idx) => {
      if (!next.length) {
        setOpen(false);
        return 0;
      }
      return Math.min(idx, next.length - 1);
    });
  };

  const openViewer = (index = 0) => {
    if (!value.length) return;
    setActiveIndex(Math.min(Math.max(index, 0), value.length - 1));
    setOpen(true);
  };

  const activeId = value[activeIndex];

  return (
    <div className={cn("relative h-14 overflow-visible", className)}>
      {value.length === 0 ? (
        <button
          type="button"
          disabled={busy || readOnly}
          className="flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-[#f7f4ec] px-1 text-xs text-muted"
          onClick={() => {
            if (readOnly) return;
            inputRef.current?.click();
          }}
        >
          <Plus className="h-4 w-4" />
          <span>{busy ? "压缩中…" : "凭证"}</span>
        </button>
      ) : (
        <div className="flex h-14 items-center gap-1.5 overflow-visible">
          {canAdd ? (
            <button
              type="button"
              className="flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-[#f7f4ec] text-xs text-muted"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Plus className="h-4 w-4" />
              <span>{busy ? "…" : "凭证"}</span>
            </button>
          ) : null}
          {value.map((id, index) => (
            <div
              key={id}
              className="relative h-14 w-14 shrink-0 overflow-visible"
            >
              <button
                type="button"
                className="h-full w-full overflow-hidden rounded-xl border border-border bg-card"
                onClick={() => openViewer(index)}
              >
                {previews[id] ? (
                  <img
                    src={previews[id]}
                    alt="凭证"
                    className="h-full w-full object-cover"
                    draggable={false}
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
                  className="absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#9a7b1a]/80 bg-white text-[#5c5346] shadow-[0_2px_6px_rgba(0,0,0,0.22)] ring-1 ring-black/5"
                  onClick={() => void onRemove(id)}
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void uploadFiles(e.target.files)}
      />

      {open && value.length > 0 ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black/80"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex items-center justify-between px-4 pb-2 pt-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="text-sm"
              onClick={() => setOpen(false)}
            >
              关闭
            </button>
            <span className="text-sm">
              {activeIndex + 1} / {value.length}
            </span>
            <span className="w-8" />
          </div>

          <div
            className="flex flex-1 items-center justify-center overflow-hidden px-0"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              touchStartX.current = e.targetTouches[0].clientX;
            }}
            onTouchEnd={(e) => {
              const delta = e.changedTouches[0].clientX - touchStartX.current;
              if (delta > 50) {
                setActiveIndex((idx) => Math.max(0, idx - 1));
              } else if (delta < -50) {
                setActiveIndex((idx) => Math.min(value.length - 1, idx + 1));
              }
            }}
          >
            {activeId && previews[activeId] ? (
              <img
                src={previews[activeId]}
                alt="凭证预览"
                className="h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              <span className="text-white/70">加载中…</span>
            )}
          </div>

          <div
            className="flex justify-center gap-2 pb-8 pt-3"
            onClick={(e) => e.stopPropagation()}
          >
            {value.map((id, index) => (
              <button
                key={id}
                type="button"
                className={cn(
                  "h-2 w-2 rounded-full",
                  index === activeIndex ? "bg-white" : "bg-white/40",
                )}
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default VoucherShelf;
