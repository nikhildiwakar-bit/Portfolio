import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Download, Search, SearchX, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Form';
import { DemoTag, EmptyState, ErrorState, HealthBar, PageHeader, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { WorkflowStatusBadge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { useQuery } from '@/hooks/useQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { listWorkflows } from '@/services/api';
import { PLATFORM_LIST, PLATFORMS } from '@/data/platforms';
import { cn, formatNumber, successRate, timeAgo, formatDateTime } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import type { PlatformId, Workflow, WorkflowStatus } from '@/types';

type SortKey = 'name' | 'health' | 'last' | 'failures' | 'success';
type StatusFilter = WorkflowStatus | 'all';

const SORTERS: Record<SortKey, (a: Workflow, b: Workflow) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  health: (a, b) => a.healthScore - b.healthScore,
  last: (a, b) => a.lastExecutionAt.localeCompare(b.lastExecutionAt),
  failures: (a, b) => a.failureCount - b.failureCount,
  success: (a, b) => successRate(a.successCount, a.failureCount) - successRate(b.successCount, b.failureCount),
};

export default function WorkflowsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as StatusFilter) ?? 'all';
  const platform = (params.get('platform') as PlatformId | 'all') ?? 'all';
  const environment = (params.get('env') as Workflow['environment'] | 'all') ?? 'all';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounce(search, 200);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'health', dir: 'asc' });

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const { data, loading, error, refetch } = useQuery(() => listWorkflows({ search: q, status, platform, environment }), [q, status, platform, environment]);

  const rows = useMemo(() => {
    const list = [...(data ?? [])].sort(SORTERS[sort.key]);
    return sort.dir === 'desc' ? list.reverse() : list;
  }, [data, sort]);

  // Unfiltered list, used only for the tab counts.
  const everything = useQuery(() => listWorkflows(), []);
  const counts = useMemo(() => {
    const list = everything.data ?? [];
    const c: Record<StatusFilter, number> = { all: list.length, healthy: 0, degraded: 0, failing: 0, paused: 0 };
    list.forEach((w) => c[w.status]++);
    return c;
  }, [everything.data]);

  const filtersActive = status !== 'all' || platform !== 'all' || environment !== 'all' || !!search;
  const clear = () => {
    setSearch('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }));

  const sortHeader = (k: SortKey, children: string, className?: string) => {
    const active = sort.key === k;
    const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th key={k} scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cn('px-3 py-2.5 font-medium', className)}>
        <button onClick={() => toggleSort(k)} className={cn('inline-flex items-center gap-1 hover:text-fg', active && 'text-fg')}>
          {children}
          <Icon className="h-3 w-3" aria-hidden />
        </button>
      </th>
    );
  };

  const exportCsv = () =>
    downloadCsv(
      'guardian-workflows-demo.csv',
      rows.map((w) => ({ id: w.id, name: w.name, platform: PLATFORMS[w.platform].name, status: w.status, environment: w.environment, owner: w.owner, team: w.team, last_execution: w.lastExecutionAt, success_30d: w.successCount, failures_30d: w.failureCount, health_score: w.healthScore })),
    );

  return (
    <div>
      <PageHeader
        eyebrow={<DemoTag />}
        title="Workflows"
        description="Every automation GUARDIAN monitors, across platforms. Counts cover the last 30 days."
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={!rows.length}>
            Export CSV
          </Button>
        }
      />

      <Tabs
        idPrefix="wf-status"
        value={status}
        onChange={(v) => setParam('status', v)}
        items={(['all', 'failing', 'degraded', 'healthy', 'paused'] as StatusFilter[]).map((s) => ({ value: s, label: s === 'all' ? 'All' : s[0]!.toUpperCase() + s.slice(1), count: counts[s] }))}
        className="mb-4"
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
          <div className="flex-1">
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setParam('q', e.target.value); }} placeholder="Search by name, owner, team or tag" aria-label="Search workflows" leading={<Search className="h-4 w-4" />} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Select aria-label="Filter by platform" value={platform} onChange={(e) => setParam('platform', e.target.value)} options={[{ value: 'all', label: 'All platforms' }, ...PLATFORM_LIST.map((p) => ({ value: p.id, label: p.name }))]} className="md:w-44" />
            <Select aria-label="Filter by environment" value={environment} onChange={(e) => setParam('env', e.target.value)} options={[{ value: 'all', label: 'All environments' }, { value: 'production', label: 'Production' }, { value: 'staging', label: 'Staging' }, { value: 'development', label: 'Development' }]} className="md:w-44" />
          </div>
          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={clear} icon={<X className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>

        <p className="px-5 pt-3 text-xs text-fg-subtle" aria-live="polite">
          {loading ? 'Loading…' : `${rows.length} workflow${rows.length === 1 ? '' : 's'}`}
        </p>

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<SearchX className="h-5 w-5" />} title="No workflows match your filters" description="Try a different search term or clear the filters." action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} />
        ) : (
          <>
            <div className={cn('hidden overflow-x-auto lg:block', loading && 'opacity-60')}>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-fg-subtle">
                    {sortHeader('name', 'Workflow', 'pl-5')}
                    <th scope="col" className="px-3 py-2.5 font-medium">Platform</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                    {sortHeader('last', 'Last execution')}
                    {sortHeader('success', 'Success', 'text-right')}
                    {sortHeader('failures', 'Failures', 'text-right')}
                    {sortHeader('health', 'Health')}
                    <th scope="col" className="w-10"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((w) => (
                    <tr key={w.id} className="group relative transition-colors hover:bg-surface-2">
                      <td className="max-w-[300px] py-3 pl-5 pr-3">
                        <Link to={`/app/workflows/${w.id}`} className="block truncate font-medium text-fg after:absolute after:inset-0 hover:text-accent">
                          {w.name}
                        </Link>
                        <p className="truncate text-xs text-fg-subtle">{w.team} · {w.environment}</p>
                      </td>
                      <td className="px-3 py-3"><PlatformMark id={w.platform} size="sm" withName /></td>
                      <td className="px-3 py-3"><WorkflowStatusBadge status={w.status} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-fg-muted" title={formatDateTime(w.lastExecutionAt)}>{timeAgo(w.lastExecutionAt)}</td>
                      <td className="px-3 py-3 text-right tabular text-fg-muted">
                        {formatNumber(w.successCount)}
                        <span className="block text-2xs text-fg-subtle">{successRate(w.successCount, w.failureCount).toFixed(1)}%</span>
                      </td>
                      <td className={cn('px-3 py-3 text-right tabular', w.failureCount > 100 ? 'text-danger' : 'text-fg-muted')}>{formatNumber(w.failureCount)}</td>
                      <td className="w-36 px-3 py-3"><HealthBar score={w.healthScore} /></td>
                      <td className="pr-4 text-fg-subtle"><ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="grid grid-cols-1 gap-px bg-line lg:hidden">
              {rows.map((w) => (
                <li key={w.id} className="bg-surface">
                  <Link to={`/app/workflows/${w.id}`} className="block p-4 hover:bg-surface-2">
                    <div className="flex items-start gap-3">
                      <PlatformMark id={w.platform} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-fg">{w.name}</p>
                        <p className="truncate text-xs text-fg-subtle">{PLATFORMS[w.platform].name} · {w.team}</p>
                      </div>
                      <WorkflowStatusBadge status={w.status} />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                      <div><p className="text-fg-subtle">Last run</p><p className="mt-0.5 text-fg-muted">{timeAgo(w.lastExecutionAt)}</p></div>
                      <div><p className="text-fg-subtle">Success / Fail</p><p className="mt-0.5 tabular text-fg-muted">{formatNumber(w.successCount)} / <span className="text-danger">{formatNumber(w.failureCount)}</span></p></div>
                      <div><p className="text-fg-subtle">Health</p><HealthBar score={w.healthScore} className="mt-1" /></div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
