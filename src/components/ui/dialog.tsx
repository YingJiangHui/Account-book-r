import React, {useEffect} from 'react';
import {X} from 'components/icons';
import {cn} from 'lib/utils';
import PortalComponent from 'component/PopUp/PortalComponent';

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
};

export function Dialog({open, onOpenChange, children}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  if (!open) return null;
  return (
    <PortalComponent>
      <div className="fixed inset-0 z-[80]">
        <button
          type="button"
          className="absolute inset-0 bg-black/40"
          aria-label="关闭"
          onClick={() => onOpenChange(false)}
        />
        {children}
      </div>
    </PortalComponent>
  );
}

export function DialogContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'absolute left-1/2 top-1/2 z-[90] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-5 shadow-xl',
        className
      )}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

export function DialogHeader({className, children}: {className?: string; children: React.ReactNode}) {
  return <div className={cn('mb-4 space-y-1 pr-6', className)}>{children}</div>;
}

export function DialogTitle({className, children}: {className?: string; children: React.ReactNode}) {
  return <h3 className={cn('text-base font-semibold text-foreground', className)}>{children}</h3>;
}

export function DialogDescription({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <p className={cn('text-sm text-muted', className)}>{children}</p>;
}

export function DialogCloseButton({onClick}: {onClick: () => void}) {
  return (
    <button
      type="button"
      className="absolute right-3 top-3 rounded-lg p-1 text-muted hover:bg-primary-soft hover:text-foreground"
      onClick={onClick}
    >
      <X className="h-4 w-4" />
    </button>
  );
}
