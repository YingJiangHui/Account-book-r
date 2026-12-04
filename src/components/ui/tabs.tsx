import React from 'react';
import {cn} from 'lib/utils';

export function Tabs({
  value,
  onValueChange,
  children,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className} data-value={value}>
      {React.Children.map(children, (child) => {
        if (!React.isValidElement(child)) return child;
        return React.cloneElement(child as React.ReactElement<any>, {value, onValueChange});
      })}
    </div>
  );
}

export function TabsList({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  return (
    <div className={cn('inline-flex h-10 items-center rounded-xl bg-primary-soft p-1 text-muted', className)}>
      {children}
    </div>
  );
}

export function TabsTrigger({
  className,
  value: itemValue,
  children,
  value,
  onValueChange,
}: {
  className?: string;
  value?: string;
  children: React.ReactNode;
  onValueChange?: (value: string) => void;
} & {value?: string}) {
  const active = value === itemValue;
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
        active ? 'bg-card text-foreground shadow-sm' : '',
        className
      )}
      onClick={() => itemValue && onValueChange && onValueChange(itemValue)}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  className,
  value: itemValue,
  children,
  value,
}: {
  className?: string;
  value?: string;
  children: React.ReactNode;
}) {
  if (value !== itemValue) return null;
  return <div className={cn('mt-3 outline-none', className)}>{children}</div>;
}
