import React, { FC } from "react";
import { X } from "components/icons";
import { cn } from "lib/utils";

type Props = {
  ariaLabel: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
};

const FloatRemoveButton: FC<Props> = ({
  ariaLabel,
  onClick,
  disabled = false,
  className,
}) => {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(
        "absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-0 bg-white text-[#5c5346]",
        className,
      )}
      style={{
        boxShadow:
          "0 0 0 3px rgba(201, 162, 39, 0.22), 0 0 10px rgba(201, 162, 39, 0.45)",
      }}
      onClick={onClick}
    >
      <X className="h-3 w-3" />
    </button>
  );
};

export default FloatRemoveButton;
