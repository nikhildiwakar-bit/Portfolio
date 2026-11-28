import type { Activity, DailyStat, Insight } from '@/types';
import { seeded } from '@/lib/utils';
import { DEMO_NOW, WORKFLOWS, minsAgo } from './workflows';

/**
 * DEMO DATA. These "AI insights" are hand-written examples showing the
 * kind of output GUARDIAN will produce once a real analysis backend is
 * connected. No model generated them.
 */
export const INSIGHTS: Insight[] = [
  {
    id: 'ins_01',
    kind: 'failure-pattern',
    title: 'Expired credentials are the main cause of failures',
    summary: 'Most recent hard failures in the invoice workflow come from an expired Ledger API credential.',
    detail: 'Authentication failures appear about 90 days after a connection is created, which matches common OAuth refresh-token lifetimes. These failures are predictable.',
    impact: 'high',
    confidence: 0.84,
    workflowIds: ['wf_invoice_sync'],
    metric: { label: 'Failures from auth errors', value: 'Most', trend: 'up', good: false },
    recommendations: ['Track credential age per connection and alert 14 days before expiry.', 'Add a pre-flight auth check step before writes.'],
    createdAt: minsAgo(35),
  },
  {
    id: 'ins_02',
    kind: 'reliability',
    title: 'Lead enrichment is stable',
    summary: 'The lead enrichment workflow has a very high success rate and steady run times.',
    detail: 'Short, predictable runs and few failures. No action needed, keep monitoring.',
    impact: 'low',
    confidence: 0.88,
    workflowIds: ['wf_lead_enrich'],
    metric: { label: 'Success rate', value: '99%+', trend: 'flat', good: true },
    recommendations: ['No action required.'],
    createdAt: minsAgo(5 * 60),
  },
];

export const ACTIVITY: Activity[] = [
  { id: 'ac1', kind: 'execution-failed', title: 'Invoice sync to ledger failed', detail: 'Post journal entry · 401 Unauthorized', at: minsAgo(4), href: '/app/workflows/wf_invoice_sync' },
  { id: 'ac2', kind: 'approval-requested', title: 'Approval requested: Pause workflow and queue invoices', detail: 'Issue ISS-1042 · critical', at: minsAgo(50), href: '/app/failures?issue=iss_1042' },
  { id: 'ac3', kind: 'issue-detected', title: 'Issue detected: Ledger API authentication failures', detail: '14 occurrences · n8n', at: minsAgo(52), href: '/app/failures?issue=iss_1042' },
];

/** 30 days of execution counts. Totals reconcile with workflow counters. */
function buildDaily(): DailyStat[] {
  const rand = seeded(42);
  const totalSuccess = WORKFLOWS.reduce((a, w) => a + w.successCount, 0);
  const totalFailed = WORKFLOWS.reduce((a, w) => a + w.failureCount, 0);
  const days = 30;
  const sW: number[] = [];
  const fW: number[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(DEMO_NOW - (days - 1 - i) * 86400000);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    sW.push((weekend ? 0.62 : 1) * (0.9 + rand() * 0.2) * (1 + i * 0.006));
    // Failure shape: small incident ~19 days ago, rising trend in the last 4 days.
    const incident = i === 10 || i === 11 ? 2.6 : 1;
    const recent = i >= days - 4 ? 1.6 + (i - (days - 4)) * 0.35 : 1;
    fW.push((weekend ? 0.7 : 1) * (0.75 + rand() * 0.5) * incident * recent);
  }
  const norm = (w: number[], total: number) => {
    const sum = w.reduce((a, b) => a + b, 0);
    const vals = w.map((x) => Math.round((x / sum) * total));
    vals[vals.length - 1]! += total - vals.reduce((a, b) => a + b, 0);
    return vals;
  };
  const s = norm(sW, totalSuccess);
  const f = norm(fW, totalFailed);
  return s.map((succ, i) => {
    const date = new Date(DEMO_NOW - (days - 1 - i) * 86400000);
    const warning = Math.round(succ * (0.018 + rand() * 0.012));
    return { date: date.toISOString().slice(0, 10), success: succ - warning, warning, failed: f[i]! };
  });
}

export const DAILY_STATS: DailyStat[] = buildDaily();
