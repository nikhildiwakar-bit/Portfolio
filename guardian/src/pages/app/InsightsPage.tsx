import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BrainCircuit, EyeOff, FlaskConical, Lightbulb, Minus, ThumbsDown, ThumbsUp, TrendingUp, Undo2, Zap, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/Misc';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { Modal } from '@/components/ui/Overlay';
import { useQuery } from '@/hooks/useQuery';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { listInsights, listWorkflows } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { cn, timeAgo } from '@/lib/utils';
import type { Insight, InsightKind } from '@/types';

type KindFilter = InsightKind | 'all';

const KIND_META: Record<InsightKind, { label: string; icon: typeof Zap; cls: string }> = {
  performance: { label: 'Performance', icon: TrendingUp, cls: 'text-info bg-info/10' },
  'failure-pattern': { label: 'Failure pattern', icon: AlertTriangle, cls: 'text-danger bg-danger/10' },
  reliability: { label: 'Reliability', icon: ShieldCheck, cls: 'text-success bg-success/10' },
  improvement: { label: 'Improvement', icon: Lightbulb, cls: 'text-warning bg-warning/10' },
};
const IMPACT_TONE = { high: 'danger', medium: 'warning', low: 'neutral' } as const;
const IMPACT_ORDER = { high: 0, medium: 1, low: 2 };

function MetricChip({ metric }: { metric: NonNullable<Insight['metric']> }) {
  const Icon = metric.trend === 'up' ? ArrowUpRight : metric.trend === 'down' ? ArrowDownRight : Minus;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2">
      <span className="text-xs text-fg-subtle">{metric.label}</span>
      <span className={cn('inline-flex items-center gap-1 text-sm font-semibold tabular', metric.good ? 'text-success' : 'text-danger')}>
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {metric.value}
      </span>
    </div>
  );
}

export default function InsightsPage() {
  const { data, loading, error, refetch } = useQuery(() => listInsights(), []);
  const wfs = useQuery(() => listWorkflows(), []);
  const [params, setParams] = useSearchParams();
  const openId = params.get('insight');
  const [kind, setKind] = useState<KindFilter>('all');
  const [sort, setSort] = useState<'impact' | 'recent' | 'confidence'>('impact');
  const [dismissed, setDismissed] = useLocalStorage<string[]>('guardian.dismissedInsights', []);
  const [feedback, setFeedback] = useLocalStorage<Record<string, 'up' | 'down'>>('guardian.insightFeedback', {});
  const [showDismissed, setShowDismissed] = useState(false);
  const { toast } = useToast();

  const all = data ?? [];
  const list = useMemo(() => {
    const l = all.filter((i) => (kind === 'all' || i.kind === kind) && (showDismissed || !dismissed.includes(i.id)));
    return l.sort((a, b) => (sort === 'impact' ? IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact] || b.confidence - a.confidence : sort === 'recent' ? b.createdAt.localeCompare(a.createdAt) : b.confidence - a.confidence));
  }, [all, kind, sort, dismissed, showDismissed]);

  const open = all.find((i) => i.id === openId);
  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('insight', id);
    else next.delete('insight');
    setParams(next, { replace: true });
  };

  const count = (k: KindFilter) => all.filter((i) => (k === 'all' || i.kind === k) && !dismissed.includes(i.id)).length;

  const giveFeedback = (id: string, v: 'up' | 'down') => {
    setFeedback((f) => ({ ...f, [id]: v }));
    toast({ title: 'Thanks for the feedback', description: 'Stored locally. In Phase 2 this will help tune insight quality.', tone: 'info' });
  };

  return (
    <div>
      <PageHeader title="AI Insights" description="Performance findings, failure patterns and reliability recommendations across your workflows." />

      <div className="mb-6 flex gap-3 rounded-xl border border-dashed border-warning/40 bg-warning/5 p-4" role="note">
        <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
        <div className="text-sm">
          <p className="font-medium text-warning">Simulated AI insights</p>
          <p className="mt-0.5 text-fg-muted">These are hand-written examples that show the format GUARDIAN will use. No AI model analysed your data. Real insights require the Phase 2 analysis backend.</p>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          idPrefix="ins"
          variant="pill"
          value={kind}
          onChange={setKind}
          items={[{ value: 'all', label: 'All', count: count('all') }, ...(Object.keys(KIND_META) as InsightKind[]).map((k) => ({ value: k, label: KIND_META[k].label, count: count(k) }))]}
        />
        <div className="flex items-center gap-2">
          <Select aria-label="Sort insights" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} options={[{ value: 'impact', label: 'Sort: Impact' }, { value: 'recent', label: 'Sort: Most recent' }, { value: 'confidence', label: 'Sort: Confidence' }]} className="w-44" />
          {dismissed.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowDismissed((s) => !s)} aria-pressed={showDismissed}>
              {showDismissed ? 'Hide' : 'Show'} dismissed ({dismissed.length})
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-56 w-full rounded-xl" />)}</div>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<BrainCircuit className="h-5 w-5" />} title="No insights in this view" description="Try another category or show dismissed insights." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((i) => {
            const M = KIND_META[i.kind];
            const isDismissed = dismissed.includes(i.id);
            return (
              <Card key={i.id} className={cn('flex flex-col p-5 transition-colors hover:border-line-strong', isDismissed && 'opacity-60')}>
                <div className="flex items-start justify-between gap-3">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium', M.cls)}>
                    <M.icon className="h-3.5 w-3.5" aria-hidden /> {M.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge tone={IMPACT_TONE[i.impact]}>{i.impact} impact</Badge>
                  </div>
                </div>
                <h2 className="mt-3 text-base font-semibold text-fg">{i.title}</h2>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-fg-muted">{i.summary}</p>
                {i.metric && (
                  <div className="mt-4">
                    <MetricChip metric={i.metric} />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="text-xs text-fg-subtle">
                    {Math.round(i.confidence * 100)}% confidence · {timeAgo(i.createdAt)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={isDismissed ? <Undo2 className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      onClick={() => setDismissed((d) => (isDismissed ? d.filter((x) => x !== i.id) : [...d, i.id]))}
                    >
                      {isDismissed ? 'Restore' : 'Dismiss'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setOpen(i.id)}>
                      Details <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {open && (
        <Modal open onClose={() => setOpen(null)} size="lg" title={open.title} description={`${KIND_META[open.kind].label} · ${Math.round(open.confidence * 100)}% confidence · simulated example`}>
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-fg">{open.summary}</p>
            <p className="text-sm leading-relaxed text-fg-muted">{open.detail}</p>
            {open.metric && <MetricChip metric={open.metric} />}
            <div>
              <h3 className="label-eyebrow">Recommendations</h3>
              <ol className="mt-2 space-y-2">
                {open.recommendations.map((r, idx) => (
                  <li key={r} className="flex gap-3 text-sm text-fg-muted">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-2xs font-semibold text-accent">{idx + 1}</span>
                    {r}
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="label-eyebrow">Related workflows</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {open.workflowIds.map((id) => {
                  const w = wfs.data?.find((x) => x.id === id);
                  return w ? (
                    <li key={id}>
                      <Link to={`/app/workflows/${id}`} className="inline-flex rounded-md border border-line bg-surface-2 px-2.5 py-1 text-xs text-fg-muted hover:border-line-strong hover:text-fg">
                        {w.name}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <span className="mr-1 text-xs text-fg-subtle">Was this insight useful?</span>
              <Button size="sm" variant={feedback[open.id] === 'up' ? 'primary' : 'secondary'} icon={<ThumbsUp className="h-3.5 w-3.5" />} onClick={() => giveFeedback(open.id, 'up')} aria-pressed={feedback[open.id] === 'up'}>
                Useful
              </Button>
              <Button size="sm" variant={feedback[open.id] === 'down' ? 'primary' : 'secondary'} icon={<ThumbsDown className="h-3.5 w-3.5" />} onClick={() => giveFeedback(open.id, 'down')} aria-pressed={feedback[open.id] === 'down'}>
                Not useful
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
