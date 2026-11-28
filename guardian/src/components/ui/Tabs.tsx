import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

/**
 * Accessible tab list (WAI-ARIA tabs pattern, arrow-key navigation).
 * Panels are rendered by the caller using `tabPanelProps`.
 */
export function Tabs<T extends string>({ items, value, onChange, idPrefix, className, variant = 'underline' }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; idPrefix: string; className?: string; variant?: 'underline' | 'pill' }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, idx: number) => {
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[next]!.value);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" className={cn('flex max-w-full items-center overflow-x-auto', variant === 'underline' ? 'gap-5 border-b border-line' : 'gap-1 rounded-lg border border-line bg-surface-2 p-1', className)}>
      {items.map((t, i) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => (refs.current[i] = el)}
            role="tab"
            id={`${idPrefix}-tab-${t.value}`}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${t.value}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors',
              variant === 'underline'
                ? cn('-mb-px border-b-2 py-2.5', active ? 'border-accent text-fg' : 'border-transparent text-fg-subtle hover:text-fg-muted')
                : cn('rounded-md px-3 py-1.5 text-xs', active ? 'bg-surface-3 text-fg shadow-card' : 'text-fg-subtle hover:text-fg-muted'),
            )}
          >
            {t.label}
            {t.count !== undefined && <span className={cn('rounded px-1.5 text-2xs tabular', active ? 'bg-accent/15 text-accent' : 'bg-surface-3 text-fg-subtle')}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const tabPanelProps = (idPrefix: string, value: string) => ({
  role: 'tabpanel' as const,
  id: `${idPrefix}-panel-${value}`,
  'aria-labelledby': `${idPrefix}-tab-${value}`,
  tabIndex: 0,
});
