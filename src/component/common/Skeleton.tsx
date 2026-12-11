import React, { FC } from "react";
import { cn } from "lib/utils";

type SkeletonProps = {
  className?: string;
};

/** 基础骨架块，跟随主题柔光 */
export const Skeleton: FC<SkeletonProps> = ({ className }) => (
  <div
    className={cn("animate-pulse rounded-xl", className)}
    style={{
      background:
        "linear-gradient(90deg, var(--primary-soft) 0%, rgba(255,255,255,0.55) 50%, var(--primary-soft) 100%)",
      backgroundSize: "200% 100%",
    }}
    aria-hidden
  />
);

export const DetailPageSkeleton: FC = () => (
  <div
    className="space-y-5 px-4 pb-8 pt-3"
    aria-busy="true"
    aria-label="加载中"
  >
    <div className="flex flex-col items-center gap-3">
      <Skeleton className="h-8 w-28 rounded-full" />
      <div className="flex w-full gap-6 px-2">
        <Skeleton className="h-5 flex-1" />
        <Skeleton className="h-5 flex-1" />
      </div>
    </div>
    {[0, 1, 2].map((block) => (
      <div key={block} className="space-y-2">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-[4.5rem] w-full rounded-2xl" />
        <Skeleton className="h-[4.5rem] w-full rounded-2xl" />
      </div>
    ))}
  </div>
);

export const StatisticsPageSkeleton: FC = () => (
  <div className="space-y-4 px-4 py-3" aria-busy="true" aria-label="加载中">
    <Skeleton className="h-4 w-40" />
    <div className="flex gap-2">
      <Skeleton className="h-9 w-20 rounded-full" />
      <Skeleton className="h-9 w-20 rounded-full" />
      <Skeleton className="h-9 w-24 rounded-full" />
    </div>
    <Skeleton className="h-28 w-full rounded-2xl" />
    <Skeleton className="h-52 w-full rounded-2xl" />
    <Skeleton className="h-52 w-full rounded-2xl" />
  </div>
);

export const MinePageSkeleton: FC = () => (
  <div className="space-y-4 px-4 py-4" aria-busy="true" aria-label="加载中">
    <Skeleton className="h-6 w-24" />
    <Skeleton className="h-24 w-full rounded-2xl" />
    <Skeleton className="h-24 w-full rounded-2xl" />
    <Skeleton className="h-6 w-20" />
    <div className="grid grid-cols-3 gap-2">
      <Skeleton className="h-16 rounded-xl" />
      <Skeleton className="h-16 rounded-xl" />
      <Skeleton className="h-16 rounded-xl" />
    </div>
    <Skeleton className="h-12 w-full rounded-xl" />
    <Skeleton className="h-12 w-full rounded-xl" />
  </div>
);
