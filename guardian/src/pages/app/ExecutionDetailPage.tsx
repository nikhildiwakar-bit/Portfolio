import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Copy, SearchX, ShieldAlert } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { DemoTag, EmptyState, ErrorState, KeyValue, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { ExecutionStatusBadge, SeverityBadge } from '@/components/ui/Badge';
import { Tabs, tabPanelProps } from '@/components/ui/Tabs';
import { useQuery } from '@/hooks/useQuery';
import { getExecution } from '@/services/api';
import { useIssues } from '@/context/IssuesContext';
import { useToast } from '@/context/ToastContext';
import { PLATFORMS } from '@/data/platforms';
import { cn, formatDateTime, formatDuration, formatTime, titleCase } from '@/lib/utils';
import type { ExecutionStatus, LogLine } from '@/types';

const BAR: Record<ExecutionStatus, string> = { success: 'bg-success/70', failed: 'bg-danger', warning: 'bg-warning/80', running: 'bg-info animate-pulse', cancelled: 'bg-line-strong' };
const LOG_CLS: Record<LogLine['level'], string> = { info: 'text-fg-muted', debug: 'text-fg-subtle', warn: 'text-warning', error: 'text-danger' };
type Level = LogLine['level'] | 'all';

export default function ExecutionDetailPage() {
  const { executionId = '' } = useParams();
  const { data: ex, loading, error, refetch } = useQuery(() => getExecution(executionId), [executionId]);
  const { issues } = useIssues();
  const { toast } = useToast();
  const [tab, setTab] = useState<'steps' | 'logs'>('steps');
  const [level, setLevel] = useState<Level>('all');

  const logs = useMemo(() => (ex?.logs ?? []).filter((l) => level === 'all' || l.level === level), [ex, level]);

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (loading && !ex) return <div className="space-y-4"><Skeleton className="h-6 w-40" /><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (!ex) return <EmptyState icon={<SearchX className="h-5 w-5" />} title="Execution not found" description={`No execution with ID “${executionId}”.`} action={<ButtonLink to="/app/executions" variant="secondary">Back to executions</ButtonLink>} />;

  const relatedIssue = issues.find((i) => i.affectedExecutions.includes(ex.id)) ?? (ex.errorCategory ? issues.find((i) => i.workflowId === ex.workflowId && i.category === ex.errorCategory) : undefined);
  const start = new Date(ex.startedAt).getTime();
  const total = Math.max(ex.durationMs, 1);

  const copyLogs = () => {
    const text = ex.logs.map((l) => `${l.ts} ${l.level.toUpperCase()} ${l.message}`).join('\n');
    navigator.clipboard?.writeText(text).then(
      () => toast({ title: 'Logs copied to clipboard', tone: 'info' }),
      () => toast({ title: 'Could not access clipboard', tone: 'warning' }),
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <Link to="/app/executions" className="inline-flex items-center gap-1.5 text-xs text-fg-subtle hover:text-fg">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Execution history
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-lg font-semibold text-fg sm:text-xl">{ex.id}</h1>
          <ExecutionStatusBadge status={ex.status} />
          <DemoTag />
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Run of{' '}
          <Link to={`/app/workflows/${ex.workflowId}`} className="text-accent hover:underline">
            {ex.workflowName}
          </Link>{' '}
          · started {formatDateTime(ex.startedAt)}
        </p>
      </div>

      {ex.errorSummary && (
        <div className="flex flex-col gap-4 rounded-xl border border-danger/30 bg-danger/5 p-4 sm:flex-row sm:items-start">
          <AlertTriangle className="h-5 w-5 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-fg">{ex.errorSummary}</p>
            <p className="mt-1 text-xs text-fg-muted">
              Category: {titleCase(ex.errorCategory ?? 'unknown')} · Failed at step “{ex.steps.find((s) => s.status === 'failed')?.name}”
            </p>
          </div>
          {relatedIssue && (
            <ButtonLink to={`/app/failures?issue=${relatedIssue.id}`} variant="secondary" size="sm" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
              View issue
            </ButtonLink>
          )}
        </div>
      )}

      <Card>
        <CardBody>
          <KeyValue
            cols="grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
            items={[
              { label: 'Workflow', value: <span className="flex items-center gap-2"><PlatformMark id={ex.platform} size="sm" />{ex.workflowName}</span> },
              { label: 'Platform', value: PLATFORMS[ex.platform].name },
              { label: 'Trigger', value: titleCase(ex.trigger) },
              { label: 'Started', value: formatTime(ex.startedAt) },
              { label: 'Duration', value: formatDuration(ex.durationMs) },
              { label: 'Steps', value: `${ex.steps.filter((s) => s.status === 'success' || s.status === 'warning').length} / ${ex.steps.length} completed` },
            ]}
          />
        </CardBody>
      </Card>

      {relatedIssue && (
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <SeverityBadge severity={relatedIssue.severity} />
            <p className="min-w-0 flex-1 text-sm text-fg">
              Part of issue <span className="font-medium">{relatedIssue.title}</span> — {relatedIssue.occurrences} occurrences
            </p>
            <Link to={`/app/failures?issue=${relatedIssue.id}`} className="text-sm text-accent hover:underline">
              Root cause & recovery →
            </Link>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-2">
          <Tabs idPrefix="ex" value={tab} onChange={setTab} items={[{ value: 'steps', label: 'Step timeline' }, { value: 'logs', label: 'Logs', count: ex.logs.length }]} className="border-b-0" />
          {tab === 'logs' && (
            <div className="flex items-center gap-2 py-2">
              <div className="flex rounded-lg border border-line bg-surface-2 p-0.5" role="group" aria-label="Log level">
                {(['all', 'error', 'warn', 'info', 'debug'] as Level[]).map((l) => (
                  <button key={l} onClick={() => setLevel(l)} aria-pressed={level === l} className={cn('rounded-md px-2 py-1 text-2xs font-medium uppercase', level === l ? 'bg-surface-3 text-fg' : 'text-fg-subtle hover:text-fg-muted')}>
                    {l}
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={copyLogs}>
                Copy
              </Button>
            </div>
          )}
        </div>
        <div className="border-t border-line" />
        {tab === 'steps' ? (
          <div {...tabPanelProps('ex', 'steps')} className="p-5">
            <ol className="space-y-3">
              {ex.steps.map((s) => {
                const offset = ((new Date(s.startedAt).getTime() - start) / total) * 100;
                const width = Math.max((s.durationMs / total) * 100, s.durationMs ? 1 : 0);
                return (
                  <li key={s.stepId} className="grid gap-2 sm:grid-cols-[200px_1fr_80px] sm:items-center">
                    <div className="flex min-w-0 items-center gap-2">
                      <ExecutionStatusBadge status={s.status} />
                      <span className="truncate text-sm text-fg">{s.name}</span>
                    </div>
                    <div className="relative h-6 rounded bg-surface-2" aria-hidden>
                      {width > 0 && <div className={cn('absolute inset-y-1 rounded-sm', BAR[s.status])} style={{ left: `${Math.min(offset, 99)}%`, width: `${Math.min(width, 100 - offset)}%` }} />}
                    </div>
                    <span className="text-right text-xs tabular text-fg-muted">{s.durationMs ? formatDuration(s.durationMs) : '—'}</span>
                    {s.message && <p className={cn('text-xs sm:col-span-3 sm:pl-[208px]', s.status === 'failed' ? 'text-danger' : 'text-fg-subtle')}>{s.message}</p>}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div {...tabPanelProps('ex', 'logs')} className="max-h-[480px] overflow-auto bg-canvas/60 p-4 font-mono text-xs leading-relaxed">
            {logs.length === 0 ? (
              <p className="text-fg-subtle">No {level} log lines.</p>
            ) : (
              logs.map((l, i) => (
                <div key={i} className="flex gap-3 whitespace-pre-wrap break-all py-0.5">
                  <span className="shrink-0 text-fg-subtle">{formatTime(l.ts)}</span>
                  <span className={cn('w-12 shrink-0 uppercase', LOG_CLS[l.level])}>{l.level}</span>
                  <span className={LOG_CLS[l.level]}>{l.message}</span>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
