import { cn } from "lib/utils";

type Variant =
  "default" | "secondary" | "ghost" | "outline" | "destructive" | "danger";
type Size = "default" | "sm" | "lg" | "wide";

const variantClass: Record<Variant, string> = {
  default: "bg-primary text-white shadow-sm active:opacity-90",
  secondary:
    "bg-card text-foreground border border-border hover:bg-primary-soft",
  ghost:
    "bg-transparent text-muted hover:bg-primary-soft hover:text-foreground",
  outline:
    "border border-border bg-card hover:border-primary hover:text-primary",
  destructive: "bg-danger text-white active:opacity-90",
  danger: "bg-danger text-white active:opacity-90",
};

const sizeClass: Record<Size, string> = {
  default: "h-11 px-4",
  sm: "h-9 px-3 text-xs",
  lg: "h-12 px-6",
  wide: "h-12 w-full px-6",
};

export function buttonVariants(options?: {
  variant?: Variant;
  size?: Size;
  className?: string;
}) {
  const variant = options?.variant || "default";
  const size = options?.size || "default";
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
    variantClass[variant],
    sizeClass[size],
    options?.className,
  );
}
