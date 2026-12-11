import React, { FC, ReactNode } from "react";
import { useDelayedReady } from "hooks/useDelayedReady";

type Props = {
  /**
   * 变化时重新进入等待（如账本 id / 路由）。
   * 不传则组件挂载时只过渡一次。
   */
  resetKey?: string | number;
  /** 超过该毫秒仍未 ready 才展示骨架，默认 250 */
  delayMs?: number;
  skeleton: ReactNode;
  children: ReactNode;
};

/**
 * 延迟骨架门闸：
 * - 等待 < delayMs：什么都不渲染
 * - 等待 ≥ delayMs：渲染 skeleton
 * - ready：渲染 children
 */
const DelayedReady: FC<Props> = ({
  resetKey = 0,
  delayMs = 250,
  skeleton,
  children,
}) => {
  const { ready, showSkeleton } = useDelayedReady(resetKey, delayMs);
  if (ready) return <>{children}</>;
  if (showSkeleton) return <>{skeleton}</>;
  return null;
};

export default DelayedReady;
