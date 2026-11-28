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
    title: 'Credential expiry is the top cause of hard failures',
    summary: '62% of critical failures in the last 30 days trace back to expired or revoked credentials across 3 workflows.',
    detail: 'Authentication failures cluster around 90-day boundaries after a connection is created, which matches common OAuth refresh-token lifetimes. These failures are fully predictable.',
    impact: 'high',
    confidence: 0.84,
    workflowIds: ['wf_invoice_sync', 'wf_payment_reconcile', 'wf_lead_enrich'],
    metric: { label: 'Share of critical failures', value: '62%', trend: 'up', good: false },
    recommendations: ['Track credential age per connection and alert 14 days before expiry.', 'Use service accounts with non-expiring tokens where the provider supports it.', 'Add a pre-flight auth check step before writes.'],
    createdAt: minsAgo(35),
  },
  {
    id: 'ins_02',
    kind: 'performance',
    title: 'Support triage agent latency up 38% week over week',
    summary: 'p95 duration rose from 10.7s to 14.8s, driven by knowledge-base retrieval and a longer prompt.',
    detail: 'Retrieval now accounts for 41% of total run time (was 27%). Prompt v14 added ~1,200 tokens of instructions, increasing model latency on every call.',
    impact: 'medium',
    confidence: 0.77,
    workflowIds: ['wf_support_triage'],
    metric: { label: 'p95 duration', value: '14.8s', trend: 'up', good: false },
    recommendations: ['Cache retrieval results for duplicate tickets.', 'Move static instructions into a system prompt prefix eligible for caching.', 'Limit retrieved passages to the top 4.'],
    createdAt: minsAgo(2 * 60),
  },
  {
    id: 'ins_03',
    kind: 'reliability',
    title: 'Three AI-agent workflows lack output validation',
    summary: 'LLM-driven steps in 3 workflows write directly to downstream systems without schema checks.',
    detail: 'Workflows with a validation step fail loudly and recover cleanly; those without one can silently write malformed data. The contract extraction workflow is the only agent with full validation today.',
    impact: 'high',
    confidence: 0.9,
    workflowIds: ['wf_research_agent', 'wf_support_triage', 'wf_churn_scoring'],
    metric: { label: 'Agents without validation', value: '3 of 4', trend: 'flat', good: false },
    recommendations: ['Add a JSON-schema validation step after every LLM call.', 'Route invalid outputs to a human review queue instead of failing.', 'Record validation failure rate as a reliability SLO.'],
    createdAt: minsAgo(5 * 60),
  },
  {
    id: 'ins_04',
    kind: 'improvement',
    title: 'Batching could cut carrier API calls by ~95%',
    summary: 'Delayed shipment alerts make one request per shipment; the carrier offers a 50-item batch endpoint.',
    detail: 'At current volume (~140 shipments/hour), batching reduces calls from ~140 to 3 per run, removing the rate-limit failures entirely and shortening runs by roughly 70%.',
    impact: 'medium',
    confidence: 0.81,
    workflowIds: ['wf_shipment_alerts'],
    metric: { label: 'Requests per run', value: '140 → 3', trend: 'down', good: true },
    recommendations: ['Switch to the batch tracking endpoint.', 'Respect Retry-After headers on 429 responses.'],
    createdAt: minsAgo(9 * 60),
  },
  {
    id: 'ins_05',
    kind: 'failure-pattern',
    title: 'Failures spike during 14:00–17:00 UTC',
    summary: '47% of all failures occur in a 3-hour window that carries 22% of execution volume.',
    detail: 'The window overlaps with peak traffic for two shared upstream APIs (Carrier API and Storefront API). Rate limits and timeouts both rise during this period.',
    impact: 'medium',
    confidence: 0.73,
    workflowIds: ['wf_shipment_alerts', 'wf_inventory_sync'],
    metric: { label: 'Failures in peak window', value: '47%', trend: 'up', good: false },
    recommendations: ['Stagger schedules for non-urgent workflows outside the peak window.', 'Introduce a shared rate-limit budget for common upstream APIs.'],
    createdAt: minsAgo(20 * 60),
  },
  {
    id: 'ins_06',
    kind: 'reliability',
    title: 'Nightly ETL is the most reliable production workflow',
    summary: '97.8% success rate over 6 months with automatic retries resolving all transient failures.',
    detail: 'Its retry-with-backoff and idempotent load pattern could be reused by the invoice and payment workflows, which currently fail on first error.',
    impact: 'low',
    confidence: 0.88,
    workflowIds: ['wf_nightly_etl', 'wf_invoice_sync', 'wf_payment_reconcile'],
    metric: { label: 'Success rate', value: '97.8%', trend: 'flat', good: true },
    recommendations: ['Document the ETL retry pattern as a team standard.', 'Apply idempotency keys to ledger writes.'],
    createdAt: minsAgo(30 * 60),
  },
  {
    id: 'ins_07',
    kind: 'improvement',
    title: 'Preview builds waste ~11 runner-hours per week',
    summary: 'Preview environments are rebuilt for documentation-only pull requests.',
    detail: '31% of preview builds are triggered by PRs that change only Markdown files. Skipping them would save time and cost without affecting coverage.',
    impact: 'low',
    confidence: 0.79,
    workflowIds: ['wf_dev_preview'],
    metric: { label: 'Avoidable builds', value: '31%', trend: 'flat', good: false },
    recommendations: ['Add a path filter that skips docs-only changes.'],
    createdAt: minsAgo(2 * 1440),
  },
  {
    id: 'ins_08',
    kind: 'performance',
    title: 'Inventory sync duration stable despite 2× catalogue growth',
    summary: 'Average duration held at ~5.2s while synced SKUs doubled over 60 days.',
    detail: 'The diff-before-update step keeps request volume proportional to changes rather than catalogue size.',
    impact: 'low',
    confidence: 0.86,
    workflowIds: ['wf_inventory_sync'],
    metric: { label: 'Avg duration', value: '5.2s', trend: 'flat', good: true },
    recommendations: ['No action required. Keep monitoring large-change days for timeouts.'],
    createdAt: minsAgo(3 * 1440),
  },
];

export const ACTIVITY: Activity[] = [
  { id: 'ac1', kind: 'execution-failed', title: 'Invoice sync to ledger failed', detail: 'Post journal entry · 401 Unauthorized', at: minsAgo(4), href: '/app/workflows/wf_invoice_sync' },
  { id: 'ac2', kind: 'approval-requested', title: 'Approval requested: Pause workflow and queue invoices', detail: 'Issue ISS-1042 · critical', at: minsAgo(50), href: '/app/failures?issue=iss_1042' },
  { id: 'ac3', kind: 'issue-detected', title: 'Issue detected: Ledger API authentication failures', detail: '14 occurrences · n8n', at: minsAgo(52), href: '/app/failures?issue=iss_1042' },
  { id: 'ac4', kind: 'approval-requested', title: 'Approval requested: Roll back prompt to v13', detail: 'Issue ISS-1041 · high', at: minsAgo(3 * 60 + 5), href: '/app/failures?issue=iss_1041' },
  { id: 'ac5', kind: 'issue-detected', title: 'Issue detected: Carrier API rate limiting', detail: '11 occurrences · Make', at: minsAgo(9 * 60), href: '/app/failures?issue=iss_1039' },
  { id: 'ac6', kind: 'workflow-recovered', title: 'Release pipeline recovered', detail: '3 consecutive successful runs', at: minsAgo(20 * 60), href: '/app/workflows/wf_release_pipeline' },
  { id: 'ac7', kind: 'approval-decided', title: 'Recovery action rejected', detail: 'Chunk inventory updates · by Sofia Martins', at: minsAgo(5 * 1440 - 120), href: '/app/failures?issue=iss_1028' },
  { id: 'ac8', kind: 'workflow-added', title: 'Workflow connected: Competitor research agent', detail: 'Custom AI Agent · production', at: minsAgo(10 * 1440), href: '/app/workflows/wf_research_agent' },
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
