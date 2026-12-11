import { useEffect, useState } from "react";

export type DelayedReadyState = {
  /** 内容可展示 */
  ready: boolean;
  /** 仅当等待超过 delayMs 仍未 ready 时为 true */
  showSkeleton: boolean;
};

/**
 * 延迟骨架：等待不足 delayMs 时不渲染骨架（空白），超时才出骨架；
 * ready 后立刻展示内容。适合路由切换等「其实很快」的过渡。
 *
 * @param resetKey 变化时重新进入等待（如账本 id）；稳定值则仅挂载时触发一次
 * @param delayMs 超过该毫秒仍未 ready 才 showSkeleton，默认 250
 */
export const useDelayedReady = (
  resetKey: string | number = 0,
  delayMs = 250,
): DelayedReadyState => {
  const [ready, setReady] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    setReady(false);
    setShowSkeleton(false);
    let cancelled = false;
    let raf2 = 0;

    const skeletonTimer = window.setTimeout(() => {
      if (!cancelled) setShowSkeleton(true);
    }, delayMs);

    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        window.clearTimeout(skeletonTimer);
        setShowSkeleton(false);
        setReady(true);
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(skeletonTimer);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [resetKey, delayMs]);

  return { ready, showSkeleton };
};
