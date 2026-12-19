import React, { FC, useEffect, useRef, useState } from "react";
import { Trash2 } from "components/icons";
import { cn } from "lib/utils";

const ACTION_WIDTH = 75;
const OPEN_THRESHOLD = 35;

type Props = {
  children: React.ReactNode;
  onDelete: () => void;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  deleteAriaLabel?: string;
};

const SwipeToDelete: FC<Props> = ({
  children,
  onDelete,
  disabled = false,
  className,
  contentClassName,
  deleteAriaLabel = "删除",
}) => {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const movedRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const offsetRef = useRef(0);
  offsetRef.current = offset;

  const clamp = (value: number) => {
    if (value > 0) return 0;
    if (value < -ACTION_WIDTH) return -ACTION_WIDTH;
    return value;
  };

  const close = () => {
    offsetRef.current = 0;
    setOffset(0);
  };

  const finishDrag = (pointerId: number) => {
    if (pointerIdRef.current !== pointerId) return;
    pointerIdRef.current = null;
    draggingRef.current = false;
    setDragging(false);
    setOffset((current) => {
      const next = current <= -OPEN_THRESHOLD ? -ACTION_WIDTH : 0;
      offsetRef.current = next;
      return next;
    });
  };

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!draggingRef.current || pointerIdRef.current !== event.pointerId)
        return;
      const delta = event.clientX - startXRef.current;
      if (Math.abs(delta) > 4) movedRef.current = true;
      const next = clamp(startOffsetRef.current + delta);
      offsetRef.current = next;
      setOffset(next);
    };
    const onUp = (event: PointerEvent) => {
      finishDrag(event.pointerId);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerIdRef.current = event.pointerId;
    startXRef.current = event.clientX;
    startOffsetRef.current = offsetRef.current;
    movedRef.current = false;
    draggingRef.current = true;
    setDragging(true);
  };

  const onContentClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (movedRef.current || offset !== 0) {
      event.preventDefault();
      event.stopPropagation();
      if (!movedRef.current && offset !== 0) close();
      movedRef.current = false;
    }
  };

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <button
        type="button"
        aria-label={deleteAriaLabel}
        disabled={disabled}
        className="absolute inset-y-0 right-0 flex w-[75px] items-center justify-center rounded-none bg-danger text-white"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onDelete();
        }}
      >
        <Trash2 className="h-5 w-5 text-white" />
      </button>
      <div
        className={cn("relative rounded-none", contentClassName || "bg-white")}
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform 0.2s",
          touchAction: "pan-y",
        }}
        onPointerDown={onPointerDown}
        onClickCapture={onContentClickCapture}
      >
        {children}
      </div>
    </div>
  );
};

export default SwipeToDelete;
