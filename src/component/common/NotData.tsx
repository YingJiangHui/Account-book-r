import React, { FC } from "react";
import { Wallet } from "components/icons";
import { cn } from "lib/utils";

type Props = {
  text: string;
  /** 次要说明，可选 */
  hint?: string;
  className?: string;
};

/** 空状态插画，色彩跟随当前账本主题 CSS 变量 */
const NotData: FC<Props> = ({ text, hint, className }) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-16 text-center",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div
        className="relative mb-5 flex h-24 w-24 items-center justify-center"
        aria-hidden
      >
        <span
          className="absolute inset-0 rounded-full opacity-90"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, #ffffff 0%, var(--primary-soft) 55%, var(--primary-soft) 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.75), 0 10px 28px var(--primary-soft)",
          }}
        />
        <span
          className="absolute -right-1 top-2 h-8 w-8 rounded-full"
          style={{ background: "var(--primary-soft)" }}
        />
        <span
          className="absolute -left-2 bottom-3 h-5 w-5 rounded-full opacity-80"
          style={{ background: "var(--primary-soft)" }}
        />
        <Wallet
          className="relative h-10 w-10"
          style={{ color: "var(--primary-deep)" }}
          strokeWidth={1.6}
        />
      </div>
      <p className="text-[15px] font-medium leading-snug text-[#5c5346]">
        {text}
      </p>
      {hint ? (
        <p className="mt-2 max-w-[14rem] text-xs leading-relaxed text-[#9a9184]">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export default NotData;
