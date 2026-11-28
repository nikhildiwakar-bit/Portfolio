import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Misc';

export function StatCard({
  label,
  value,
  icon,
  delta,
  footer,
  to,
  loading,
  tone = 'accent',
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  delta?: { value: string; direction: 'up' | 'down'; good: boolean };
  footer?: ReactNode;
  to?: string;
  loading?: boolean;
  tone?: 'accent' | 'success' | 'danger' | 'warning';
}) {
  const toneCls = { accent: 'text-accent bg-accent/10', success: 'text-success bg-success/10', danger: 'text-danger bg-danger/10', warning: 'text-warning bg-warning/10' }[tone];
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', toneCls)} aria-hidden>
          {icon}
        </span>
      </div>
      {loading ? <Skeleton className="mt-2 h-8 w-24" /> : <p className="mt-1 text-[28px] font-semibold leading-tight tracking-tight tabular text-fg">{value}</p>}
      <div className="mt-2 flex min-h-[20px] items-center gap-2 text-xs">
        {delta && (
          <span className={cn('inline-flex items-center gap-0.5 font-medium', delta.good ? 'text-success' : 'text-danger')}>
            {delta.direction === 'up' ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
            {delta.value}
          </span>
        )}
        {footer && <span className="text-fg-subtle">{footer}</span>}
      </div>
    </>
  );
  const cls = 'card block p-5 transition-colors';
  return to ? (
    <Link to={to} className={cn(cls, 'hover:border-line-strong')}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
