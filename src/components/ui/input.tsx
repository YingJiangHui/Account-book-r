import * as React from 'react';
import {cn} from 'lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({className, type, ...props}, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-11 w-full rounded-xl border border-transparent bg-primary-soft/40 px-3 py-2 text-sm text-foreground shadow-[inset_0_0_0_1px_rgba(31,26,20,0.06)] outline-none transition-[box-shadow,background-color] placeholder:text-muted focus:bg-card focus:shadow-[0_0_0_3px_var(--primary-soft),inset_0_0_0_1px_var(--primary)]',
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = 'Input';
