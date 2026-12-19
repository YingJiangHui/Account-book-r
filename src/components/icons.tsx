import React from "react";

type IconProps = React.SVGProps<SVGSVGElement>;

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const ChevronDown = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const ChevronLeft = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="m15 18-6-6 6-6" />
  </svg>
);

export const ChevronRight = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="m9 18 6-6-6-6" />
  </svg>
);

export const Plus = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const X = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

export const List = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M8 6h13" />
    <path d="M8 12h13" />
    <path d="M8 18h13" />
    <path d="M3 6h.01" />
    <path d="M3 12h.01" />
    <path d="M3 18h.01" />
  </svg>
);

export const BarChart3 = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M3 3v18h18" />
    <path d="M18 17V9" />
    <path d="M13 17V5" />
    <path d="M8 17v-3" />
  </svg>
);

export const UserRound = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <circle cx="12" cy="8" r="5" />
    <path d="M20 21a8 8 0 0 0-16 0" />
  </svg>
);

export const Shirt = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.46a1 1 0 0 0 .99.85H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.85l.58-3.46a2 2 0 0 0-1.34-2.23z" />
  </svg>
);

/** 篝火，用于「食」 */
export const Flame = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);

export const UtensilsCrossed = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8" />
    <path d="M15 15 3.3 3.3" />
    <path d="m22 16-4.5-4.5" />
    <path d="m8 8-5 5" />
    <path d="m2 22 5-5" />
    <path d="m14 14 7 7" />
  </svg>
);

export const Home = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="m3 9 9-7 9 7" />
    <path d="M9 22V12h6v10" />
  </svg>
);

export const Bike = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <circle cx="18.5" cy="17.5" r="3.5" />
    <circle cx="5.5" cy="17.5" r="3.5" />
    <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
    <path d="M12 17.5V14l-3-3 4-3 2 3h3" />
  </svg>
);

export const Cross = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
  </svg>
);

export const Tag = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
    <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
  </svg>
);

export const Sparkles = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M12 3v3" />
    <path d="M12 18v3" />
    <path d="M3 12h3" />
    <path d="M18 12h3" />
    <path d="m5.6 5.6 2.1 2.1" />
    <path d="m16.3 16.3 2.1 2.1" />
    <path d="m16.3 5.6-2.1 2.1" />
    <path d="m5.6 16.3 2.1-2.1" />
  </svg>
);

export const Wallet = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
    <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
    <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
  </svg>
);

export const Trash2 = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
  </svg>
);

export const ImageIcon = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
  </svg>
);

export const Download = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
);

export const Upload = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M12 21V9" />
    <path d="m7 14 5-5 5 5" />
    <path d="M5 3h14" />
  </svg>
);

export const Pencil = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  </svg>
);

export const Archive = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <rect width="20" height="5" x="2" y="3" rx="1" />
    <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
    <path d="M10 12h4" />
  </svg>
);

export const RotateCcw = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const RotateCw = (props: IconProps) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...base} {...props}>
    <path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);
