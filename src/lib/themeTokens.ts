import { ThemeKey } from "./types";

export const themePresets: Record<
  ThemeKey,
  {
    label: string;
    primary: string;
    primarySoft: string;
    primaryDeep: string;
  }
> = {
  gold: {
    label: "金",
    primary: "#c9a227",
    primarySoft: "rgba(201, 162, 39, 0.16)",
    primaryDeep: "#9a7b1a",
  },
  tao: {
    label: "陶",
    primary: "#c46b3a",
    primarySoft: "rgba(196, 107, 58, 0.16)",
    primaryDeep: "#9a4f28",
  },
  song: {
    label: "松",
    primary: "#4f7a5a",
    primarySoft: "rgba(79, 122, 90, 0.16)",
    primaryDeep: "#355641",
  },
  mo: {
    label: "墨",
    primary: "#3d3d3d",
    primarySoft: "rgba(61, 61, 61, 0.12)",
    primaryDeep: "#1f1f1f",
  },
};

export const baseTokens = {
  ink: "#1f1a14",
  paper: "#faf7f0",
  muted: "#8a8174",
  card: "#ffffff",
  border: "#e8e0d2",
  danger: "#b54a3c",
};

export function applyThemeKey(themeKey: ThemeKey) {
  const preset = themePresets[themeKey];
  const root = document.documentElement;
  root.style.setProperty("--primary", preset.primary);
  root.style.setProperty("--primary-soft", preset.primarySoft);
  root.style.setProperty("--primary-deep", preset.primaryDeep);
  root.style.setProperty("--ring", preset.primary);
}
