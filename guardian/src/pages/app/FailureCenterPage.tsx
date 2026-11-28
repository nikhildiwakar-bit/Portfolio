import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BrainCircuit, CheckCircle2, ChevronRight, ClipboardCheck, ExternalLink, RotateCcw, Search, ShieldAlert, ShieldCheck, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Form';
import { DemoTag, EmptyState, ErrorState, PageHeader, PlatformMark, Skeleton } from '@/components/ui/Misc';
import { Badge, IssueStatusBadge, SeverityBadge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { Drawer, Modal } from '@/components/ui/Overlay';
import { ApprovalModal } from '@/components/failures/ApprovalModal';
import { useIssues } from '@/context/IssuesContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn, formatDateTime, timeAgo, titleCase } from '@/lib/utils';
import type { ErrorCategory, Issue, IssueStatus, Severity } from '@/types';

type View = 'active' | 'awaiting-approval' | 'closed' | 'all';
const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const RISK_TONE = { low: 'success', medium: 'warning', high: 'danger' } as const;
const SEV_BORDER: Record<Severity, string> = { critical: 'before:bg-danger', high: 'before:bg-warning', medium: 'before:bg-info', low: 'before:bg-fg-subtle' };

const inView = (i: Issue, v: View) =>
  v === 'all' ? true : v === 'active' ? i.status === 'open' || i.status === 'awaiting-approval' : v === 'awaiting-approval' ? i.status === 'awaiting-approval' : i.status === 'resolved' || i.status === 'approved' || i.status === 'rejected';

const issueKey = (id: string) => id.toUpperCase().replace('_', '-');

function IssueDetail({ issue, onApprove, onReject, onResolve }: { issue: Issue; onApprove: (actionId: string) => void; onReject: (actionId: string) => void; onResolve: () => void }) {
  const decidable = issue.status === 'open' || issue.status === 'awaiting-approval';
  const conf = Math.round(issue.rootCause.confidence * 100);
  return (
    <div className="space-y-6 p-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={issue.severity} />
          <IssueStatusBadge status={issue.status} />
          <Badge>{titleCase(issue.category)}</Badge>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{issue.summary}</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <dt className="label-eyebrow">Workflow</dt>
            <dd className="mt-1 text-sm">
              <Link to={`/app/workflows/${issue.workflowId}`} className="inline-flex items-center gap-1.5 text-accent hover:underline">
                <PlatformMark id={issue.platform} size="sm" /> {issue.workflowName}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="label-eyebrow">Detected</dt>
            <dd className="mt-1 text-sm text-fg" title={formatDateTime(issue.detectedAt)}>{timeAgo(issue.detectedAt)}</dd>
          </div>
          <div>
            <dt className="label-eyebrow">Occurrences</dt>
            <dd className="mt-1 text-sm tabular text-fg">{issue.occurrences}</dd>
          </div>
        </dl>
      </div>

      <section aria-labelledby={`rca-${issue.id}`} className="rounded-xl border border-accent/25 bg-accent/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`rca-${issue.id}`} className="flex items-center gap-2 text-sm font-semibold text-fg">
            <BrainCircuit className="h-4 w-4 text-accent" aria-hidden /> Root-cause analysis
          </h3>
          <DemoTag label="Simulated AI" />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-fg">{issue.rootCause.hypothesis}</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-xs text-fg-subtle">Confidence</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" role="meter" aria-valuenow={conf} aria-valuemin={0} aria-valuemax={100} aria-label="Confidence">
            <div className="h-full rounded-full bg-accent" style={{ width: `${conf}%` }} />
          </div>
          <span className="text-xs font-medium tabular text-fg">{conf}%</span>
        </div>
        <p className="mt-4 label-eyebrow">Evidence</p>
        <ul className="mt-2 space-y-1.5">
          {issue.rootCause.evidence.map((e) => (
            <li key={e} className="flex gap-2 text-sm text-fg-muted">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-fg-subtle" aria-hidden />
              {e}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={`ra-${issue.id}`}>
        <div className="flex items-center justify-between">
          <h3 id={`ra-${issue.id}`} className="text-sm font-semibold text-fg">Suggested recovery actions</h3>
          <span className="text-xs text-fg-subtle">Ranked by risk</span>
        </div>
        <ul className="mt-3 space-y-3">
          {[...issue.recoveryActions]
            .sort((a, b) => ['low', 'medium', 'high'].indexOf(a.risk) - ['low', 'medium', 'high'].indexOf(b.risk))
            .map((a) => {
              const decided = issue.decision?.actionId === a.id ? issue.decision : undefined;
              return (
                <li key={a.id} className={cn('rounded-lg border bg-surface-2 p-4', decided?.outcome === 'approved' ? 'border-accent/40' : decided ? 'border-line opacity-80' : 'border-line')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-fg">{a.title}</p>
                    <Badge tone={RISK_TONE[a.risk]}>{a.risk} risk</Badge>
                    {a.requiresApproval && <Badge tone="neutral">Requires approval</Badge>}
                  </div>
                  <p className="mt-1.5 text-sm text-fg-muted">{a.description}</p>
                  <p className="mt-1.5 text-xs text-fg-subtle">Impact: {a.estimatedImpact}</p>
                  {decided ? (
                    <p className={cn('mt-3 flex items-start gap-1.5 text-xs', decided.outcome === 'approved' ? 'text-accent' : 'text-fg-muted')}>
                      {decided.outcome === 'approved' ? <ThumbsUp className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> : <ThumbsDown className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />}
                      <span>
                        {titleCase(decided.outcome)} by {decided.decidedBy} {timeAgo(decided.decidedAt)} (simulated){decided.note ? ` — “${decided.note}”` : ''}
                      </span>
                    </p>
                  ) : decidable ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => onApprove(a.id)} icon={<ThumbsUp className="h-3.5 w-3.5" />}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => onReject(a.id)} icon={<ThumbsDown className="h-3.5 w-3.5" />}>
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
        </ul>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-fg">Affected executions</h3>
        {issue.affectedExecutions.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {issue.affectedExecutions.map((id) => (
              <li key={id}>
                <Link to={`/app/executions/${id}`} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-2xs text-fg-muted hover:border-line-strong hover:text-fg">
                  {id} <ExternalLink className="h-3 w-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-fg-subtle">No sampled executions in the current window.</p>
        )}
      </section>

      {issue.status !== 'resolved' && (
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-fg-subtle">Fixed outside GUARDIAN? Mark the issue resolved to close it.</p>
          <Button variant="outline" size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={onResolve}>
            Mark resolved
          </Button>
        </div>
      )}
    </div>
  );
}

export default function FailureCenterPage() {
  const { issues, decide, resolve, resetDemo, loading: issuesLoading, error: issuesError, refetch: refetchIssues } = useIssues();
  const { user } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const isDesktop = useMediaQuery('(min-width: 1280px)');

  const view = (params.get('status') === 'awaiting-approval' ? 'awaiting-approval' : (params.get('view') as View)) || 'active';
  const selectedId = params.get('issue');
  const workflowFilter = params.get('workflow');
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [category, setCategory] = useState<ErrorCategory | 'all'>('all');
  const [pending, setPending] = useState<{ issueId: string; actionId: string; mode: 'approve' | 'reject' } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return issues
      .filter((i) => inView(i, view))
      .filter((i) => severity === 'all' || i.severity === severity)
      .filter((i) => category === 'all' || i.category === category)
      .filter((i) => !workflowFilter || i.workflowId === workflowFilter)
      .filter((i) => !term || [i.title, i.workflowName, i.id, i.summary].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.detectedAt.localeCompare(a.detectedAt));
  }, [issues, view, severity, category, search, workflowFilter]);

  const selected = issues.find((i) => i.id === selectedId) ?? (isDesktop ? filtered[0] : undefined);
  const counts = (v: View) => issues.filter((i) => inView(i, v)).length;
  const categories = [...new Set(issues.map((i) => i.category))];
  const pendingIssue = pending ? issues.find((i) => i.id === pending.issueId) : undefined;
  const pendingAction = pendingIssue?.recoveryActions.find((a) => a.id === pending?.actionId);

  const record = (note: string) => {
    if (!pending || !user) return;
    decide(pending.issueId, { actionId: pending.actionId, outcome: pending.mode === 'approve' ? 'approved' : 'rejected', decidedBy: user.name, decidedAt: new Date().toISOString(), note: note || undefined });
    if (pending.mode === 'reject') toast({ title: 'Recovery action rejected', description: 'Decision recorded locally. No action was taken.', tone: 'info' });
  };

  const detail = selected ? (
    <IssueDetail
      key={selected.id}
      issue={selected}
      onApprove={(actionId) => setPending({ issueId: selected.id, actionId, mode: 'approve' })}
      onReject={(actionId) => setPending({ issueId: selected.id, actionId, mode: 'reject' })}
      onResolve={() => {
        resolve(selected.id);
        toast({ title: `${issueKey(selected.id)} marked resolved`, description: 'Stored in this browser (demo).' });
      }}
    />
  ) : null;

  return (
    <div>
      <PageHeader
        eyebrow={<DemoTag />}
        title="Failure Center"
        description="Detected issues, root-cause analysis and recovery actions awaiting human approval. Recovery is simulated in Phase 1 — nothing is executed."
        actions={
          <Button variant="ghost" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setConfirmReset(true)}>
            Reset demo decisions
          </Button>
        }
      />

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
        <p className="text-sm text-fg-muted">
          <span className="font-medium text-fg">Human-in-the-loop by design.</span> GUARDIAN proposes; people decide. Every approval in this demo runs a local dry-run simulation and is recorded only in your browser.
        </p>
      </div>

      <Tabs
        idPrefix="issues"
        value={view}
        onChange={(v) => update({ view: v === 'active' ? null : v, status: null, issue: null })}
        items={[
          { value: 'active', label: 'Active', count: counts('active') },
          { value: 'awaiting-approval', label: 'Awaiting approval', count: counts('awaiting-approval') },
          { value: 'closed', label: 'Closed', count: counts('closed') },
          { value: 'all', label: 'All', count: counts('all') },
        ]}
        className="mb-4"
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card className="self-start">
          <div className="space-y-3 border-b border-line p-4">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search issues" aria-label="Search issues" leading={<Search className="h-4 w-4" />} />
            <div className="grid grid-cols-2 gap-3">
              <Select aria-label="Filter by severity" value={severity} onChange={(e) => setSeverity(e.target.value as Severity | 'all')} options={[{ value: 'all', label: 'All severities' }, ...(['critical', 'high', 'medium', 'low'] as Severity[]).map((s) => ({ value: s, label: titleCase(s) }))]} />
              <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value as ErrorCategory | 'all')} options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: titleCase(c) }))]} />
            </div>
            {workflowFilter && (
              <button onClick={() => update({ workflow: null })} className="inline-flex items-center gap-1.5 rounded-md bg-accent/10 px-2 py-1 text-xs text-accent hover:bg-accent/15">
                Workflow: {issues.find((i) => i.workflowId === workflowFilter)?.workflowName ?? workflowFilter} <X className="h-3 w-3" aria-hidden />
                <span className="sr-only">Remove workflow filter</span>
              </button>
            )}
          </div>
          {issuesError ? (
            <ErrorState error={issuesError} onRetry={refetchIssues} />
          ) : issuesLoading ? (
            <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={view === 'awaiting-approval' ? <ClipboardCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />} title={view === 'awaiting-approval' ? 'No pending approvals' : 'No issues match'} description="Adjust filters or switch tabs." />
          ) : (
            <ul className="divide-y divide-line" aria-label="Issues">
              {filtered.map((i) => {
                const active = selected?.id === i.id;
                return (
                  <li key={i.id}>
                    <button
                      onClick={() => update({ issue: i.id })}
                      aria-current={active ? 'true' : undefined}
                      className={cn('relative block w-full px-4 py-3.5 text-left transition-colors before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:rounded-full hover:bg-surface-2', SEV_BORDER[i.severity], active && 'bg-surface-2')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-2xs text-fg-subtle">{issueKey(i.id)}</span>
                        <span className="text-2xs text-fg-subtle">{timeAgo(i.detectedAt)}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-fg">{i.title}</p>
                      <p className="mt-0.5 truncate text-xs text-fg-subtle">{i.workflowName}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <SeverityBadge severity={i.severity} />
                        <IssueStatusBadge status={i.status as IssueStatus} />
                        <span className="ml-auto text-2xs text-fg-subtle xl:hidden">
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {isDesktop && (
          <Card className="self-start">
            {selected ? (
              <>
                <CardHeader title={selected.title} description={`${issueKey(selected.id)} · ${selected.workflowName}`} />
                {detail}
              </>
            ) : (
              <EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Select an issue" description="Choose an issue to see its root-cause analysis and recovery options." />
            )}
          </Card>
        )}
      </div>

      {!isDesktop && (
        <Drawer open={!!selected} onClose={() => update({ issue: null })} title={selected?.title} subtitle={selected ? `${issueKey(selected.id)} · ${selected.workflowName}` : undefined}>
          {detail}
        </Drawer>
      )}

      {pendingIssue && pendingAction && pending && <ApprovalModal open onClose={() => setPending(null)} issue={pendingIssue} action={pendingAction} mode={pending.mode} onConfirm={record} />}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        size="sm"
        title="Reset demo decisions?"
        description="All approvals, rejections and resolutions you made in this browser will be cleared."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
                toast({ title: 'Demo decisions reset', tone: 'info' });
              }}
            >
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">The sample issues will return to their original state.</p>
      </Modal>
    </div>
  );
}
