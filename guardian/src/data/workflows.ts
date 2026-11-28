import type { Workflow, WorkflowStep } from '@/types';

/**
 * DEMO DATA. Fictional workflows for a fictional company ("Northwind Logistics").
 * Nothing here represents a real automation run.
 *
 * Timestamps are expressed as offsets from `DEMO_NOW` so the demo always
 * looks recent.
 */
export const DEMO_NOW = (() => {
  const d = new Date();
  d.setSeconds(0, 0);
  return d.getTime();
})();

export const minsAgo = (m: number) => new Date(DEMO_NOW - m * 60_000).toISOString();
export const daysAgo = (d: number) => minsAgo(d * 1440);

const s = (id: string, name: string, type: WorkflowStep['type'], service: string): WorkflowStep => ({ id, name, type, service });

export const WORKFLOWS: Workflow[] = [
  {
    id: 'wf_invoice_sync',
    name: 'Invoice sync to ledger',
    description: 'Pulls approved invoices from the billing system every 15 minutes and posts journal entries to the accounting ledger.',
    platform: 'n8n',
    status: 'failing',
    environment: 'production',
    owner: 'Priya Raman',
    team: 'Finance Ops',
    tags: ['finance', 'erp', 'critical'],
    schedule: 'Every 15 min',
    lastExecutionAt: minsAgo(4),
    successCount: 2381,
    failureCount: 214,
    avgDurationMs: 8400,
    p95DurationMs: 21300,
    healthScore: 41,
    createdAt: daysAgo(210),
    steps: [
      s('st1', 'Cron trigger', 'trigger', 'Scheduler'),
      s('st2', 'Fetch approved invoices', 'http', 'Billing API'),
      s('st3', 'Map to journal entry', 'transform', 'Code'),
      s('st4', 'Validate totals', 'condition', 'Logic'),
      s('st5', 'Post journal entry', 'http', 'Ledger API'),
      s('st6', 'Notify #finance-ops', 'action', 'Slack'),
    ],
  },
  {
    id: 'wf_lead_enrich',
    name: 'Inbound lead enrichment',
    description: 'Enriches new CRM leads with firmographic data and routes them to the right sales queue.',
    platform: 'zapier',
    status: 'healthy',
    environment: 'production',
    owner: 'Marcus Lee',
    team: 'Revenue Ops',
    tags: ['sales', 'crm'],
    schedule: 'On new lead (webhook)',
    lastExecutionAt: minsAgo(2),
    successCount: 5120,
    failureCount: 31,
    avgDurationMs: 2300,
    p95DurationMs: 4100,
    healthScore: 97,
    createdAt: daysAgo(340),
    steps: [
      s('st1', 'New lead webhook', 'trigger', 'CRM'),
      s('st2', 'Lookup company', 'http', 'Enrichment API'),
      s('st3', 'Score lead', 'transform', 'Formatter'),
      s('st4', 'Route by territory', 'condition', 'Paths'),
      s('st5', 'Assign owner', 'action', 'CRM'),
    ],
  },
];

export const workflowById = (id: string) => WORKFLOWS.find((w) => w.id === id);
