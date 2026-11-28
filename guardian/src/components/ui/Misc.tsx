import type { ReactNode } from 'react';
import { FlaskConical, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { PLATFORMS } from '@/data/platforms';
import type { PlatformId } from '@/types';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-3', className)} aria-hidden />;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-2 text-fg-subtle">{icon}</div>}
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-fg-subtle">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Shown when loading data failed. Always offers a retry. */
export function ErrorState({ error, onRetry, title = 'Could not load this data' }: { error?: Error | null; onRetry?: () => void; title?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center" role="alert">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-danger/30 bg-danger/10 text-danger">
        <TriangleAlert className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-sm font-medium text-fg">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-fg-subtle">{error?.message ?? 'Something went wrong. Please try again.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Marks content as demo / simulated. Used everywhere sample data is shown. */
export function DemoTag({ label = 'Demo data', className }: { label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded border border-dashed border-warning/40 bg-warning/5 px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide text-warning', className)} title="Sample data for demonstration. Not from a real automation run.">
      <FlaskConical className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}

export function PlatformMark({ id, size = 'md', withName }: { id: PlatformId; size?: 'sm' | 'md'; withName?: boolean }) {
  const p = PLATFORMS[id];
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        className={cn('inline-flex shrink-0 items-center justify-center rounded-md font-mono font-semibold ring-1 ring-inset', size === 'sm' ? 'h-5 w-5 text-[9px]' : 'h-7 w-7 text-[10px]')}
        style={{ color: p.color, backgroundColor: `${p.color}1a`, boxShadow: `inset 0 0 0 1px ${p.color}40` }}
        aria-hidden
      >
        {p.mark}
      </span>
      {withName && <span className="truncate text-sm text-fg-muted">{p.name}</span>}
    </span>
  );
}

export function HealthBar({ score, className, hideValue }: { score: number; className?: string; hideValue?: boolean }) {
  const color = score >= 85 ? 'bg-success' : score >= 60 ? 'bg-warning' : 'bg-danger';
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 w-full min-w-[48px] overflow-hidden rounded-full bg-surface-3" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Health score">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${score}%` }} />
      </div>
      {!hideValue && <span className="w-7 shrink-0 text-right text-xs tabular text-fg-muted">{score}</span>}
    </div>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="7" className="fill-accent/15" />
        <path d="M16 5l9 3.5v6.8c0 5.6-3.8 10.1-9 11.7-5.2-1.6-9-6.1-9-11.7V8.5L16 5z" fill="none" className="stroke-accent" strokeWidth="2" strokeLinejoin="round" />
        <path d="M11.5 16l3.2 3.2 6-6.4" fill="none" className="stroke-fg" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && <span className="text-[15px] font-semibold tracking-[0.14em] text-fg">GUARDIAN</span>}
    </span>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function KeyValue({ items, className, cols = 'grid-cols-2 sm:grid-cols-3' }: { items: { label: string; value: ReactNode }[]; className?: string; cols?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', cols, className)}>
      {items.map((it) => (
        <div key={it.label} className="min-w-0">
          <dt className="label-eyebrow">{it.label}</dt>
          <dd className="mt-1 truncate text-sm text-fg">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
