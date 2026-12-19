import * as React from "react";
import { cn } from "lib/utils";
import { buttonVariants } from "./button-variants";

export { buttonVariants };

type Variant =
  "default" | "secondary" | "ghost" | "outline" | "destructive" | "danger";
type Size = "default" | "sm" | "lg" | "wide";

export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
