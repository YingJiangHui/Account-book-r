import React from "react";
import { themePresets } from "lib/themeTokens";
import { ThemeKey } from "lib/types";
import { cn } from "lib/utils";

type Props = {
  value: ThemeKey;
  onChange: (key: ThemeKey) => void;
  className?: string;
};

const ThemeColorPicker: React.FC<Props> = ({ value, onChange, className }) => {
  return (
    <div className={cn("grid grid-cols-4 gap-2", className)}>
      {(Object.keys(themePresets) as ThemeKey[]).map((key) => {
        const preset = themePresets[key];
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-sm transition",
              selected ? "bg-card" : "bg-transparent",
            )}
            style={{
              borderColor: selected ? preset.primary : "var(--border)",
              boxShadow: selected ? `0 0 0 2px ${preset.primary}55` : "none",
              color: preset.primaryDeep,
            }}
            onClick={() => onChange(key)}
          >
            <span
              className={cn(
                "h-5 w-5 rounded-full border-2 border-white",
                selected ? "scale-110" : "opacity-90",
              )}
              style={{
                background: preset.primary,
                boxShadow: selected
                  ? `0 0 0 2px ${preset.primary}`
                  : `0 0 0 1px ${preset.primary}66`,
              }}
            />
            <span>{preset.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ThemeColorPicker;
