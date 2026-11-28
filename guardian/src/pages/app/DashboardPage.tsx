import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, AlertOctagon, ArrowRight, BrainCircuit, CheckCircle2, ClipboardCheck, PlusCircle, RotateCcw, ShieldAlert, Workflow as WorkflowIcon, XCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DemoTag, EmptyState, ErrorState, HealthBar, PageHeader, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { Tabs } from '@/components/ui/Tabs';
import { ButtonLink } from '@/components/ui/Button';
import { SeverityBadge, WorkflowStatusBadge } from '@/components/ui/Badge';
import { StatCard } from '@/components/shared/StatCard';
import { CategoryBarChart, FailureTrendChart, HealthBreakdown, VolumeChart } from '@/components/charts/Charts';
import { useQuery } from '@/hooks/useQuery';
import { getActivity, getDailyStats, getOverview, listExecutions, listInsights, listWorkflows } from '@/services/api';
import { useIssues } from '@/context/IssuesContext';
import { useAuth } from '@/context/AuthContext';
import { cn, formatCompact, formatNumber, successRate, timeAgo, titleCase } from '@/lib/utils';
import type { ActivityKind } from '@/types';

type Range = '7' | '14' | '30';

const ACTIVITY_ICON: Record<ActivityKind, { icon: typeof Activity; cls: string }> = {
  'execution-failed': { icon: XCircle, cls: 'text-danger bg-danger/10' },
  'issue-detected': { icon: AlertOctagon, cls: 'text-warning bg-warning/10' },
  'approval-requested': { icon: ClipboardCheck, cls: 'text-accent bg-accent/10' },
  'approval-decided': { icon: CheckCircle2, cls: 'text-fg-muted bg-surface-3' },
  'workflow-recovered': { icon: RotateCcw, cls: 'text-success bg-success/10' },
  'workflow-added': { icon: PlusCircle, cls: 'text-fg-muted bg-surface-3' },
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { issues } = useIssues();
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>('14');

  const overview = useQuery(() => getOverview(issues), [issues]);
  const stats = useQuery(() => getDailyStats(30), []);
  const workflows = useQuery(() => listWorkflows(), []);
  const activity = useQuery(() => getActivity(), []);
  const insights = useQuery(() => listInsights(), []);
  const failedRuns = useQuery(() => listExecutions({ status: 'failed' }), []);

  const failedQuery = [overview, stats, workflows, activity, insights, failedRuns].find((q) => q.error);
  const retryAll = () => [overview, stats, workflows, activity, insights, failedRuns].forEach((q) => q.refetch());

  const days = Number(range);
  const current = useMemo(() => stats.data?.slice(-days) ?? [], [stats.data, days]);
  const previous = useMemo(() => (days < 30 ? stats.data?.slice(-days * 2, -days) ?? [] : []), [stats.data, days]);

  const sum = (rows: typeof current) => rows.reduce((a, d) => ({ ok: a.ok + d.success + d.warning, failed: a.failed + d.failed }), { ok: 0, failed: 0 });
  const cur = sum(current);
  const prev = sum(previous);
  const delta = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
  const okDelta = delta(cur.ok, prev.ok);
  const failDelta = delta(cur.failed, prev.failed);

  const categories = useMemo(() => {
    const counts: Record<string, number> = {};
    failedRuns.data?.forEach((e) => {
      if (e.errorCategory) counts[e.errorCategory] = (counts[e.errorCategory] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([k, v]) => ({ label: titleCase(k), value: v }))
      .sort((a, b) => b.value - a.value);
  }, [failedRuns.data]);

  const attention = useMemo(() => (workflows.data ?? []).filter((w) => w.status === 'failing' || w.status === 'degraded').sort((a, b) => a.healthScore - b.healthScore), [workflows.data]);
  const pending = issues.filter((i) => i.status === 'awaiting-approval');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<DemoTag />}
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="Reliability overview for your workspace. All figures below are sample data, not live monitoring."
        actions={<Tabs idPrefix="range" variant="pill" value={range} onChange={setRange} items={[{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }]} />}
      />

      {failedQuery?.error && (
        <Card>
          <ErrorState error={failedQuery.error} onRetry={retryAll} title="Some dashboard data could not be loaded" />
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Workflows monitored" value={overview.data?.totalWorkflows ?? '—'} loading={overview.loading && !overview.data} icon={<WorkflowIcon className="h-4 w-4" />} footer={overview.data ? `${overview.data.activeWorkflows} active · ${overview.data.statusBreakdown.paused} paused` : undefined} to="/app/workflows" />
        <StatCard
          label={`Successful executions · ${range}d`}
          value={formatNumber(cur.ok)}
          loading={stats.loading}
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
          delta={previous.length ? { value: `${Math.abs(okDelta).toFixed(1)}%`, direction: okDelta >= 0 ? 'up' : 'down', good: okDelta >= 0 } : undefined}
          footer={previous.length ? 'vs previous period' : `${successRate(cur.ok, cur.failed).toFixed(2)}% success rate`}
          to="/app/executions?status=success"
        />
        <StatCard
          label={`Failed executions · ${range}d`}
          value={formatNumber(cur.failed)}
          loading={stats.loading}
          tone="danger"
          icon={<XCircle className="h-4 w-4" />}
          delta={previous.length ? { value: `${Math.abs(failDelta).toFixed(1)}%`, direction: failDelta >= 0 ? 'up' : 'down', good: failDelta < 0 } : undefined}
          footer={previous.length ? 'vs previous period' : `${(100 - successRate(cur.ok, cur.failed)).toFixed(2)}% failure rate`}
          to="/app/executions?status=failed"
        />
        <StatCard label="Pending approvals" value={pending.length} tone="warning" icon={<ClipboardCheck className="h-4 w-4" />} footer={`${overview.data?.openIssues ?? '—'} open issues`} to="/app/failures?status=awaiting-approval" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Execution volume" description={`All workflows · daily runs over the last ${range} days`} action={<span className="text-xs tabular text-fg-subtle">{formatCompact(cur.ok + cur.failed)} runs</span>} />
          <CardBody>{stats.loading ? <Skeleton className="h-[240px] w-full" /> : <VolumeChart data={current} />}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Workflow health" description="Current status of monitored workflows" />
          <CardBody>
            {overview.data ? <HealthBreakdown breakdown={overview.data.statusBreakdown} onSelect={(s) => navigate(`/app/workflows?status=${s}`)} /> : <Skeleton className="h-[140px] w-full" />}
            <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
              <span className="text-xs text-fg-subtle">Overall success rate (30d)</span>
              <span className="text-sm font-semibold tabular text-fg">{overview.data ? `${overview.data.successRate.toFixed(2)}%` : '—'}</span>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Failure trend" description={`Failed executions per day · last ${range} days`} action={<span className="text-xs tabular text-danger">{formatNumber(cur.failed)} failed</span>} />
          <CardBody>{stats.loading ? <Skeleton className="h-[240px] w-full" /> : <FailureTrendChart data={current} />}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Failures by category" description="Sampled executions from the last 7 days" action={<ButtonLink to="/app/executions?status=failed" variant="ghost" size="sm">View runs</ButtonLink>} />
          <CardBody>{failedRuns.loading ? <Skeleton className="h-[240px] w-full" /> : <CategoryBarChart data={categories} />}</CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Needs attention" description="Failing and degraded workflows, lowest health first" action={<ButtonLink to="/app/workflows" variant="ghost" size="sm">All workflows <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>} />
          {workflows.loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : attention.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="Everything looks healthy" />
          ) : (
            <ul className="divide-y divide-line">
              {attention.map((w) => {
                const issue = issues.find((i) => i.workflowId === w.id && (i.status === 'open' || i.status === 'awaiting-approval'));
                return (
                  <li key={w.id}>
                    <Link to={`/app/workflows/${w.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-surface-2">
                      <PlatformMark id={w.platform} />
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="truncate text-sm font-medium text-fg">{w.name}</p>
                        <p className="truncate text-xs text-fg-subtle">{issue ? issue.title : `${w.team} · last run ${timeAgo(w.lastExecutionAt)}`}</p>
                      </div>
                      {issue && <SeverityBadge severity={issue.severity} />}
                      <WorkflowStatusBadge status={w.status} />
                      <HealthBar score={w.healthScore} className="w-24" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent activity" action={<DemoTag label="Sample" />} />
          {activity.loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <ol className="relative px-5 py-4">
              {activity.data?.slice(0, 6).map((a, idx, arr) => {
                const meta = ACTIVITY_ICON[a.kind];
                const inner = (
                  <div className="flex gap-3">
                    <div className="relative flex flex-col items-center">
                      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', meta.cls)}>
                        <meta.icon className="h-3.5 w-3.5" aria-hidden />
                      </span>
                      {idx < arr.length - 1 && <span className="w-px flex-1 bg-line" aria-hidden />}
                    </div>
                    <div className="min-w-0 pb-4">
                      <p className="text-sm text-fg">{a.title}</p>
                      <p className="mt-0.5 text-xs text-fg-subtle">
                        {a.detail} · {timeAgo(a.at)}
                      </p>
                    </div>
                  </div>
                );
                return <li key={a.id}>{a.href ? <Link to={a.href} className="block rounded-md hover:bg-surface-2/60">{inner}</Link> : inner}</li>;
              })}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-accent" aria-hidden /> AI insights
              </span>
            }
            description="Example insights — simulated until an analysis backend is connected"
            action={<ButtonLink to="/app/insights" variant="ghost" size="sm">View all <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>}
          />
          <ul className="divide-y divide-line">
            {(insights.data ?? []).slice(0, 3).map((i) => (
              <li key={i.id}>
                <Link to={`/app/insights?insight=${i.id}`} className="block px-5 py-4 transition-colors hover:bg-surface-2">
                  <div className="flex items-center gap-2">
                    <span className="label-eyebrow">{titleCase(i.kind)}</span>
                    <span className="text-2xs text-fg-subtle">· {Math.round(i.confidence * 100)}% confidence</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-fg">{i.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-fg-muted">{i.summary}</p>
                </Link>
              </li>
            ))}
            {insights.loading && <li className="p-5"><Skeleton className="h-16 w-full" /></li>}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-warning" aria-hidden /> Awaiting your approval
              </span>
            }
            description="Recovery actions are simulated in Phase 1 — nothing is executed"
            action={<ButtonLink to="/app/failures" variant="ghost" size="sm">Failure Center <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>}
          />
          {pending.length === 0 ? (
            <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="No pending approvals" description="You’re all caught up." />
          ) : (
            <ul className="divide-y divide-line">
              {pending.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <SeverityBadge severity={i.severity} />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate text-sm font-medium text-fg">{i.title}</p>
                    <p className="truncate text-xs text-fg-subtle">
                      {i.workflowName} · {i.recoveryActions.length} suggested action{i.recoveryActions.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <ButtonLink to={`/app/failures?issue=${i.id}`} size="sm" variant="secondary">
                    Review
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
