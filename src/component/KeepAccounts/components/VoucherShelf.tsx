import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
// CRA/webpack4 不支持 package exports，需直指 dist
import "yet-another-react-lightbox/dist/styles.css";
import { Plus, X } from "components/icons";
import { compressImage, createVoucherId } from "lib/compressImage";
import { getVoucher, putVoucher, unlinkVouchersIfUnreferenced } from "lib/db";
import { MAX_VOUCHERS_PER_RECORD } from "lib/types";
import { cn } from "lib/utils";

type Props = {
  value: string[];
  onChange: (ids: string[]) => void;
  readOnly?: boolean;
  className?: string;
};

const SLOT_REM = 3.5;
const GAP_REM = 0.375;
const ANIM_MS = 300;
const SHELF_WIDTH = `calc(${MAX_VOUCHERS_PER_RECORD} * ${SLOT_REM}rem + ${
  MAX_VOUCHERS_PER_RECORD - 1
} * ${GAP_REM}rem)`;

const slotsWidth = (slots: number) => {
  if (slots <= 0) return "0rem";
  return `calc(${slots} * ${SLOT_REM}rem + ${Math.max(slots - 1, 0)} * ${GAP_REM}rem)`;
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

/** 新插入缩略图：先 0 宽再展开，与上传按钮收缩同步 */
const useEnteredMap = (ids: string[]) => {
  const idsKey = ids.join("|");
  const booted = useRef(false);
  const [entered, setEntered] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    ids.forEach((id) => {
      init[id] = true;
    });
    return init;
  });

  useEffect(() => {
    const list = idsKey ? idsKey.split("|") : [];
    if (!booted.current) {
      booted.current = true;
      const init: Record<string, boolean> = {};
      list.forEach((id) => {
        init[id] = true;
      });
      setEntered(init);
      return;
    }

    setEntered((prev) => {
      const next: Record<string, boolean> = {};
      list.forEach((id) => {
        // 已有的保持展开；新 id 先 false，下一帧再 true 触发 transition
        next[id] = prev[id] === true;
      });
      return next;
    });

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setEntered((prev) => {
          const next = { ...prev };
          list.forEach((id) => {
            next[id] = true;
          });
          return next;
        });
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [idsKey]);

  return entered;
};

const VoucherShelf: FC<Props> = ({
  value,
  onChange,
  readOnly = false,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const previews = useVoucherPreviews(value);
  const entered = useEnteredMap(value);

  const remain = MAX_VOUCHERS_PER_RECORD - value.length;
  const slides = useMemo(
    () =>
      value
        .map((id) => previews[id])
        .filter(Boolean)
        .map((src) => ({ src: src as string, alt: "凭证" })),
    [value, previews],
  );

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
    const next = value.filter((item) => item !== id);
    onChange(next);
    await unlinkVouchersIfUnreferenced([id], { extraKeepIds: next });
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

  // 剩余槽位与 MAX_VOUCHERS_PER_RECORD 联动：满额时宽度收为 0
  const addSlots = Math.max(0, MAX_VOUCHERS_PER_RECORD - value.length);
  const addWidth = slotsWidth(addSlots);
  const showAddGap = addSlots > 0 && value.length > 0;

  return (
    <div className={cn("relative h-14 overflow-visible", className)}>
      <div
        className="flex h-14 items-center overflow-visible"
        style={readOnly ? undefined : { width: SHELF_WIDTH }}
      >
        {!readOnly ? (
          <button
            type="button"
            disabled={busy || addSlots <= 0}
            aria-hidden={addSlots <= 0}
            tabIndex={addSlots <= 0 ? -1 : undefined}
            className={cn(
              "flex h-14 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-dashed bg-[#f7f4ec] text-xs text-muted ease-out",
              addSlots > 0
                ? "border-border opacity-100"
                : "pointer-events-none border-transparent opacity-0",
            )}
            style={{
              width: addWidth,
              marginRight: showAddGap ? `${GAP_REM}rem` : 0,
              transitionProperty: "width, margin, opacity, border-color",
              transitionDuration: `${ANIM_MS}ms`,
            }}
            onClick={() => {
              if (addSlots <= 0) return;
              inputRef.current?.click();
            }}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="shrink-0 whitespace-nowrap">
              {busy ? "压缩中…" : "凭证"}
            </span>
          </button>
        ) : null}
        {value.map((id, index) => {
          const isIn = entered[id] === true;
          return (
            <div
              key={id}
              className="relative h-14 shrink-0 ease-out"
              style={{
                width: isIn ? `${SLOT_REM}rem` : "0rem",
                marginLeft: index > 0 && isIn ? `${GAP_REM}rem` : 0,
                overflow: isIn ? "visible" : "hidden",
                transitionProperty: "width, margin",
                transitionDuration: `${ANIM_MS}ms`,
              }}
            >
              <div
                className="relative h-14 w-14 origin-left ease-out"
                style={{
                  opacity: isIn ? 1 : 0,
                  transform: isIn ? "scale(1)" : "scale(0.72)",
                  transitionProperty: "opacity, transform",
                  transitionDuration: `${ANIM_MS}ms`,
                }}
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
            </div>
          );
        })}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void uploadFiles(e.target.files)}
      />

      <Lightbox
        open={open && slides.length > 0}
        close={() => setOpen(false)}
        index={activeIndex}
        slides={slides}
        controller={{ closeOnBackdropClick: true }}
        carousel={{
          finite: true,
          imageFit: "contain",
          padding: 0,
        }}
        render={{
          buttonPrev: slides.length <= 1 ? () => null : undefined,
          buttonNext: slides.length <= 1 ? () => null : undefined,
        }}
        on={{
          view: ({ index }) => setActiveIndex(index),
          // 单击图片关闭
          click: () => setOpen(false),
        }}
        styles={{
          container: { backgroundColor: "rgba(0, 0, 0, 0.85)" },
        }}
      />
    </div>
  );
};

export default VoucherShelf;
