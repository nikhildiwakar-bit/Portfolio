import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useClickOutside } from '@/hooks/useClickOutside';

export interface DropdownItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  onSelect: () => void;
  selected?: boolean;
  danger?: boolean;
  description?: ReactNode;
}

/** Menu button with keyboard support (Esc closes, arrows move focus). */
export function Dropdown({ trigger, items, align = 'right', header, label, className }: { trigger: (props: { open: boolean; toggle: () => void; id: string }) => ReactNode; items: DropdownItem[]; align?: 'left' | 'right'; header?: ReactNode; label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(refs, close, open);

  useEffect(() => {
    if (!open) return;
    const first = menu.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    const els = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const idx = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      setOpen(false);
      (wrap.current?.querySelector('[aria-haspopup]') as HTMLElement | null)?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      els[(idx + 1) % els.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      els[(idx - 1 + els.length) % els.length]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrap} className={cn('relative', className)} onKeyDown={open ? onKeyDown : undefined}>
      {trigger({ open, toggle: () => setOpen((o) => !o), id })}
      {open && (
        <div ref={menu} role="menu" aria-label={label} id={`${id}-menu`} className={cn('absolute z-50 mt-2 min-w-[220px] animate-fade-in rounded-lg border border-line bg-surface-2 p-1 shadow-pop', align === 'right' ? 'right-0' : 'left-0')}>
          {header && <div className="border-b border-line px-3 py-2.5">{header}</div>}
          {items.map((it) => (
            <button
              key={it.key}
              role="menuitem"
              type="button"
              tabIndex={-1}
              onClick={() => {
                it.onSelect();
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors focus:bg-surface-3 hover:bg-surface-3',
                it.danger ? 'text-danger' : 'text-fg-muted hover:text-fg focus:text-fg',
              )}
            >
              {it.icon && <span className="shrink-0 text-fg-subtle">{it.icon}</span>}
              <span className="min-w-0 flex-1">
                {it.label}
                {it.description && <span className="block text-xs text-fg-subtle">{it.description}</span>}
              </span>
              {it.selected && <Check className="h-4 w-4 text-accent" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
