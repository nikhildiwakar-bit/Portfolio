import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { History, List, Rows3, Search, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Form';
import { DemoTag, EmptyState, ErrorState, PageHeader, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { ExecutionStatusBadge } from '@/components/ui/Badge';
import { ExecutionList } from '@/components/shared/ExecutionList';
import { useQuery } from '@/hooks/useQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { listExecutions } from '@/services/api';
import { PLATFORM_LIST } from '@/data/platforms';
import { cn, formatDuration, formatNumber, formatTime } from '@/lib/utils';
import type { Execution, ExecutionStatus, PlatformId } from '@/types';

const PAGE = 40;
const STATUS_DOT: Record<ExecutionStatus, string> = { success: 'bg-success', failed: 'bg-danger', warning: 'bg-warning', running: 'bg-info', cancelled: 'bg-fg-subtle' };

function Timeline({ executions }: { executions: Execution[] }) {
  const groups = useMemo(() => {
    const g = new Map<string, Execution[]>();
    executions.forEach((e) => {
      const key = new Date(e.startedAt).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
      g.set(key, [...(g.get(key) ?? []), e]);
    });
    return [...g.entries()];
  }, [executions]);

  return (
    <div className="px-4 py-2 sm:px-5">
      {groups.map(([day, list]) => (
        <section key={day} className="py-3">
          <h3 className="sticky top-14 z-[1] -mx-1 bg-surface px-1 py-1.5 text-xs font-semibold text-fg-muted">{day}</h3>
          <ol className="ml-1 border-l border-line">
            {list.map((e) => (
              <li key={e.id} className="relative pl-5">
                <span className={cn('absolute -left-[5px] top-[18px] h-2.5 w-2.5 rounded-full ring-4 ring-surface', STATUS_DOT[e.status])} aria-hidden />
                <Link to={`/app/executions/${e.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-surface-2">
                  <span className="w-[60px] font-mono text-xs tabular text-fg-subtle">{formatTime(e.startedAt)}</span>
                  <PlatformMark id={e.platform} size="sm" />
                  <span className="min-w-0 flex-1 basis-40 truncate text-sm text-fg">{e.workflowName}</span>
                  <ExecutionStatusBadge status={e.status} />
                  <span className="w-16 text-right text-xs tabular text-fg-muted">{formatDuration(e.durationMs)}</span>
                  {e.errorSummary && <span className="w-full truncate pl-[72px] text-xs text-danger/90">{e.errorSummary}</span>}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export default function ExecutionsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as ExecutionStatus | 'all') ?? 'all';
  const platform = (params.get('platform') as PlatformId | 'all') ?? 'all';
  const timeWindow = params.get('window') ?? '168';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounce(search, 200);
  const [view, setView] = useLocalStorage<'table' | 'timeline'>('guardian.executionsView', 'table');
  const [limit, setLimit] = useState(PAGE);

  const setParam = (key: string, value: string, def = 'all') => {
    const next = new URLSearchParams(params);
    if (!value || value === def) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
    setLimit(PAGE);
  };

  const { data, loading, error, refetch } = useQuery(() => listExecutions({ status, platform, search: q, sinceHours: Number(timeWindow) }), [status, platform, q, timeWindow]);
  const all = data ?? [];
  const shown = all.slice(0, limit);

  const counts = useMemo(() => {
    const c = { success: 0, failed: 0, warning: 0, running: 0 };
    all.forEach((e) => e.status in c && c[e.status as keyof typeof c]++);
    return c;
  }, [all]);
  const avg = all.length ? all.reduce((a, e) => a + e.durationMs, 0) / all.length : 0;

  const filtersActive = status !== 'all' || platform !== 'all' || timeWindow !== '168' || !!search;

  return (
    <div>
      <PageHeader
        eyebrow={<DemoTag />}
        title="Execution history"
        description="Individual runs across all workflows. Showing a sample of recent executions (up to 7 days)."
        actions={
          <div className="flex rounded-lg border border-line bg-surface-2 p-1" role="group" aria-label="View mode">
            {(
              [
                { v: 'table', label: 'Table', icon: List },
                { v: 'timeline', label: 'Timeline', icon: Rows3 },
              ] as const
            ).map((o) => (
              <button key={o.v} onClick={() => setView(o.v)} aria-pressed={view === o.v} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium', view === o.v ? 'bg-surface-3 text-fg shadow-card' : 'text-fg-subtle hover:text-fg-muted')}>
                <o.icon className="h-3.5 w-3.5" aria-hidden /> {o.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { k: 'all', label: 'Total', value: all.length, cls: 'text-fg' },
          { k: 'success', label: 'Succeeded', value: counts.success, cls: 'text-success' },
          { k: 'failed', label: 'Failed', value: counts.failed, cls: 'text-danger' },
          { k: 'warning', label: 'Warnings', value: counts.warning, cls: 'text-warning' },
        ].map((s) => (
          <button key={s.k} onClick={() => setParam('status', s.k)} aria-pressed={status === s.k} className={cn('card p-3 text-left transition-colors hover:border-line-strong', status === s.k && 'border-accent/50 ring-1 ring-accent/30')}>
            <p className="text-xs text-fg-subtle">{s.label}</p>
            <p className={cn('mt-0.5 text-lg font-semibold tabular', s.cls)}>{formatNumber(s.value)}</p>
          </button>
        ))}
        <div className="card col-span-2 p-3 sm:col-span-1">
          <p className="text-xs text-fg-subtle">Avg duration</p>
          <p className="mt-0.5 text-lg font-semibold tabular text-fg">{formatDuration(avg)}</p>
        </div>
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="flex-1">
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setParam('q', e.target.value, ''); }} placeholder="Search by execution ID, workflow or error" aria-label="Search executions" leading={<Search className="h-4 w-4" />} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
            <Select aria-label="Filter by status" value={status} onChange={(e) => setParam('status', e.target.value)} options={[{ value: 'all', label: 'All statuses' }, { value: 'success', label: 'Success' }, { value: 'failed', label: 'Failed' }, { value: 'warning', label: 'Warning' }, { value: 'running', label: 'Running' }]} className="lg:w-36" />
            <Select aria-label="Filter by platform" value={platform} onChange={(e) => setParam('platform', e.target.value)} options={[{ value: 'all', label: 'All platforms' }, ...PLATFORM_LIST.map((p) => ({ value: p.id, label: p.name }))]} className="lg:w-44" />
            <Select aria-label="Time window" value={timeWindow} onChange={(e) => setParam('window', e.target.value, '168')} options={[{ value: '24', label: 'Last 24 hours' }, { value: '72', label: 'Last 3 days' }, { value: '168', label: 'Last 7 days' }]} className="lg:w-40" />
          </div>
          {filtersActive && (
            <Button variant="ghost" size="sm" icon={<X className="h-3.5 w-3.5" />} onClick={() => { setSearch(''); setParams(new URLSearchParams(), { replace: true }); }}>
              Clear
            </Button>
          )}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : all.length === 0 ? (
          <EmptyState icon={<History className="h-5 w-5" />} title="No executions match your filters" description="Widen the time window or clear filters." />
        ) : (
          <div className={cn(loading && 'opacity-60 transition-opacity')}>
            {view === 'table' ? <ExecutionList executions={shown} /> : <Timeline executions={shown} />}
            <div className="flex flex-col items-center gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-between">
              <p className="text-xs text-fg-subtle" aria-live="polite">
                Showing {shown.length} of {formatNumber(all.length)} executions
              </p>
              {shown.length < all.length && (
                <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                  Load {Math.min(PAGE, all.length - shown.length)} more
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
