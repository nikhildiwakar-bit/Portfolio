import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BellOff, Bell, Bot, ChevronRight, Copy, Download, GitBranch, Globe, Clock, Shuffle, Zap, ShieldAlert, History, SearchX } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { DemoTag, EmptyState, ErrorState, HealthBar, KeyValue, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { IssueStatusBadge, SeverityBadge, WorkflowStatusBadge, Badge } from '@/components/ui/Badge';
import { Tabs, tabPanelProps } from '@/components/ui/Tabs';
import { Select } from '@/components/ui/Form';
import { ExecutionDurationChart } from '@/components/charts/Charts';
import { ExecutionList } from '@/components/shared/ExecutionList';
import { useQuery } from '@/hooks/useQuery';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { getWorkflow, listExecutions } from '@/services/api';
import { useIssues } from '@/context/IssuesContext';
import { useToast } from '@/context/ToastContext';
import { PLATFORMS } from '@/data/platforms';
import { cn, formatDate, formatDuration, formatNumber, successRate, timeAgo, titleCase } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import type { ExecutionStatus, WorkflowStep } from '@/types';

type Tab = 'overview' | 'executions' | 'issues';

const STEP_ICON: Record<WorkflowStep['type'], typeof Zap> = { trigger: Zap, action: GitBranch, transform: Shuffle, condition: GitBranch, ai: Bot, http: Globe };

export default function WorkflowDetailPage() {
  const { workflowId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });
  const [execStatus, setExecStatus] = useState<ExecutionStatus | 'all'>('all');
  const [muted, setMuted] = useLocalStorage<string[]>('guardian.mutedWorkflows', []);
  const { toast } = useToast();
  const { issues } = useIssues();

  const wf = useQuery(() => getWorkflow(workflowId), [workflowId]);
  const runs = useQuery(() => listExecutions({ workflowId }), [workflowId]);
  const workflow = wf.data;
  const wfIssues = issues.filter((i) => i.workflowId === workflowId);
  const filteredRuns = useMemo(() => (runs.data ?? []).filter((e) => execStatus === 'all' || e.status === execStatus), [runs.data, execStatus]);

  // Which step failed most often in sampled runs → highlighted in the pipeline.
  const stepFailures = useMemo(() => {
    const c: Record<string, number> = {};
    runs.data?.forEach((e) => e.steps.forEach((s) => s.status === 'failed' && (c[s.stepId] = (c[s.stepId] ?? 0) + 1)));
    return c;
  }, [runs.data]);

  if (wf.error) return <ErrorState error={wf.error} onRetry={wf.refetch} />;

  if (wf.loading && !workflow) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!workflow) {
    return <EmptyState icon={<SearchX className="h-5 w-5" />} title="Workflow not found" description={`No workflow with ID “${workflowId}” exists in this workspace.`} action={<ButtonLink to="/app/workflows" variant="secondary">Back to workflows</ButtonLink>} />;
  }

  const isMuted = muted.includes(workflow.id);
  const rate = successRate(workflow.successCount, workflow.failureCount);
  const openIssues = wfIssues.filter((i) => i.status === 'open' || i.status === 'awaiting-approval').length;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/app/workflows" className="inline-flex items-center gap-1.5 text-xs text-fg-subtle hover:text-fg">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Workflows
        </Link>
        <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <PlatformMark id={workflow.platform} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{workflow.name}</h1>
                <WorkflowStatusBadge status={workflow.status} />
                <DemoTag />
              </div>
              <p className="mt-1 max-w-2xl text-sm text-fg-muted">{workflow.description}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {workflow.tags.map((t) => (
                  <Badge key={t}>{t}</Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => {
                navigator.clipboard?.writeText(workflow.id).then(
                  () => toast({ title: 'Workflow ID copied', description: workflow.id, tone: 'info' }),
                  () => toast({ title: 'Could not access clipboard', tone: 'warning' }),
                );
              }}
            >
              Copy ID
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={isMuted ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              onClick={() => {
                setMuted((m) => (isMuted ? m.filter((x) => x !== workflow.id) : [...m, workflow.id]));
                toast({ title: isMuted ? 'Alerts unmuted' : 'Alerts muted for this workflow', description: 'Preference saved in this browser (demo).', tone: 'info' });
              }}
              aria-pressed={isMuted}
            >
              {isMuted ? 'Unmute alerts' : 'Mute alerts'}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Success rate · 30d', value: `${rate.toFixed(1)}%`, sub: `${formatNumber(workflow.successCount)} successful` },
          { label: 'Failures · 30d', value: formatNumber(workflow.failureCount), sub: `${openIssues} open issue${openIssues === 1 ? '' : 's'}`, danger: workflow.failureCount > 50 },
          { label: 'Avg / p95 duration', value: formatDuration(workflow.avgDurationMs), sub: `p95 ${formatDuration(workflow.p95DurationMs)}` },
          { label: 'Health score', value: workflow.healthScore, bar: true },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-fg-muted">{s.label}</p>
            <p className={cn('mt-1 text-2xl font-semibold tabular', s.danger ? 'text-danger' : 'text-fg')}>{s.value}</p>
            {s.bar ? <HealthBar score={workflow.healthScore} className="mt-2" hideValue /> : <p className="mt-1 text-xs text-fg-subtle">{s.sub}</p>}
          </Card>
        ))}
      </div>

      <Tabs
        idPrefix="wf"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'executions', label: 'Executions', count: runs.data?.length },
          { value: 'issues', label: 'Issues', count: wfIssues.length },
        ]}
      />

      {tab === 'overview' && (
        <div {...tabPanelProps('wf', 'overview')} className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader title="Recent execution durations" description="Most recent sampled runs, oldest → newest. Bar colour shows outcome; hover for details." />
              <CardBody>{runs.loading ? <Skeleton className="h-[180px] w-full" /> : <ExecutionDurationChart executions={runs.data?.slice(0, 28) ?? []} />}</CardBody>
            </Card>
            <Card>
              <CardHeader title="Workflow steps" description="Steps with failures in recent runs are highlighted" />
              <ol className="p-5">
                {workflow.steps.map((s, i) => {
                  const Icon = STEP_ICON[s.type];
                  const fails = stepFailures[s.id] ?? 0;
                  return (
                    <li key={s.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border', fails ? 'border-danger/40 bg-danger/10 text-danger' : 'border-line bg-surface-2 text-fg-muted')}>
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        {i < workflow.steps.length - 1 && <span className="my-1 w-px flex-1 bg-line" aria-hidden />}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2 pb-5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-fg">{s.name}</p>
                          <p className="text-xs text-fg-subtle">{titleCase(s.type)} · {s.service}</p>
                        </div>
                        {fails > 0 && <Badge tone="danger">{fails} failure{fails > 1 ? 's' : ''} in recent runs</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader title="Details" />
              <CardBody>
                <KeyValue
                  cols="grid-cols-2"
                  items={[
                    { label: 'Platform', value: PLATFORMS[workflow.platform].name },
                    { label: 'Environment', value: titleCase(workflow.environment) },
                    { label: 'Owner', value: workflow.owner },
                    { label: 'Team', value: workflow.team },
                    { label: 'Schedule', value: workflow.schedule },
                    { label: 'Last run', value: timeAgo(workflow.lastExecutionAt) },
                    { label: 'Monitored since', value: formatDate(workflow.createdAt) },
                    { label: 'Workflow ID', value: <span className="font-mono text-xs">{workflow.id}</span> },
                  ]}
                />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Open issues" action={<ButtonLink to={`/app/failures?workflow=${workflow.id}`} variant="ghost" size="sm">Failure Center</ButtonLink>} />
              {wfIssues.length === 0 ? (
                <EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="No issues detected" />
              ) : (
                <ul className="divide-y divide-line">
                  {wfIssues.map((i) => (
                    <li key={i.id}>
                      <Link to={`/app/failures?issue=${i.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-fg">{i.title}</p>
                          <div className="mt-1 flex gap-1.5"><SeverityBadge severity={i.severity} /><IssueStatusBadge status={i.status} /></div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-fg-subtle" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'executions' && (
        <Card {...tabPanelProps('wf', 'executions')}>
          <CardHeader
            title="Execution history"
            description="Sampled runs from the last 7 days"
            action={
              <>
                <Select aria-label="Filter executions by status" value={execStatus} onChange={(e) => setExecStatus(e.target.value as ExecutionStatus | 'all')} options={[{ value: 'all', label: 'All statuses' }, { value: 'success', label: 'Success' }, { value: 'failed', label: 'Failed' }, { value: 'warning', label: 'Warning' }, { value: 'running', label: 'Running' }]} className="w-36" />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => downloadCsv(`${workflow.id}-executions-demo.csv`, filteredRuns.map((e) => ({ id: e.id, status: e.status, started_at: e.startedAt, duration_ms: e.durationMs, trigger: e.trigger, error: e.errorSummary })))}
                  disabled={!filteredRuns.length}
                >
                  CSV
                </Button>
              </>
            }
          />
          {runs.loading ? <div className="p-5"><Skeleton className="h-40 w-full" /></div> : filteredRuns.length ? <ExecutionList executions={filteredRuns} showWorkflow={false} /> : <EmptyState icon={<History className="h-5 w-5" />} title="No executions match this filter" />}
        </Card>
      )}

      {tab === 'issues' && (
        <Card {...tabPanelProps('wf', 'issues')}>
          <CardHeader title="Issues for this workflow" />
          {wfIssues.length === 0 ? (
            <EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="No issues detected" description="GUARDIAN groups related failures into issues. None exist for this workflow." />
          ) : (
            <ul className="divide-y divide-line">
              {wfIssues.map((i) => (
                <li key={i.id}>
                  <Link to={`/app/failures?issue=${i.id}`} className="block px-5 py-4 hover:bg-surface-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={i.severity} />
                      <IssueStatusBadge status={i.status} />
                      <span className="text-xs text-fg-subtle">detected {timeAgo(i.detectedAt)} · {i.occurrences} occurrences</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-fg">{i.title}</p>
                    <p className="mt-1 text-sm text-fg-muted">{i.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
        <Clock className="h-3.5 w-3.5" aria-hidden /> Sample data. GUARDIAN is not connected to {PLATFORMS[workflow.platform].name} in Phase 1.
      </p>
    </div>
  );
}
