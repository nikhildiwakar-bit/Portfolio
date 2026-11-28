import type { ErrorCategory, Execution, ExecutionStatus, LogLine, StepResult, Workflow } from '@/types';
import { seeded } from '@/lib/utils';
import { DEMO_NOW, WORKFLOWS } from './workflows';

/**
 * DEMO DATA. Generated deterministically (seeded PRNG) so the same
 * executions appear on every load. These are not real runs.
 */

interface ErrorTemplate {
  stepIndex: number;
  category: ErrorCategory;
  summary: string;
  log: string;
}

const ERRORS: Record<string, ErrorTemplate[]> = {
  wf_invoice_sync: [
    { stepIndex: 4, category: 'authentication', summary: 'Ledger API returned 401 Unauthorized — OAuth token expired', log: 'POST /v2/journal-entries -> 401 {"error":"invalid_token","error_description":"The access token expired"}' },
    { stepIndex: 3, category: 'data-validation', summary: 'Journal entry debit/credit mismatch (Δ 0.01) on 3 invoices', log: 'Validation failed: sum(debit)=18420.37 sum(credit)=18420.36 for batch INV-2291..2293' },
  ],
  wf_support_triage: [
    { stepIndex: 4, category: 'llm-output', summary: 'Model output failed JSON schema validation (missing "priority")', log: 'SchemaError: required property "priority" not found at $.classification' },
    { stepIndex: 2, category: 'timeout', summary: 'Vector store query exceeded 10s timeout', log: 'TimeoutError: retrieval did not complete within 10000ms (index=kb-prod-v3)' },
  ],
  wf_shipment_alerts: [
    { stepIndex: 1, category: 'rate-limit', summary: 'Carrier API rate limit hit (429) after 120 requests', log: 'GET /tracking/batch -> 429 Too Many Requests; Retry-After: 60' },
  ],
  wf_research_agent: [
    { stepIndex: 2, category: 'upstream-outage', summary: 'Web tool returned 503 for 7 of 12 sources; agent aborted plan', log: 'ToolError: fetch failed (503) after 3 retries; plan step 4/9 aborted' },
    { stepIndex: 3, category: 'llm-output', summary: 'Summary exceeded context window (max tokens reached)', log: 'ContextLengthExceeded: input 131,402 tokens > limit 128,000' },
  ],
  wf_payment_reconcile: [
    { stepIndex: 2, category: 'schema-mismatch', summary: 'Bank feed field "amount" changed from number to string', log: 'TypeError: cannot compare string "1,204.50" with number at match_transactions:42' },
  ],
  wf_inventory_sync: [
    { stepIndex: 3, category: 'timeout', summary: 'Storefront API request timed out after 30s', log: 'ETIMEDOUT PUT /products/bulk (30000ms)' },
  ],
  wf_release_pipeline: [
    { stepIndex: 2, category: 'configuration', summary: 'E2E tests failed: missing PORTAL_BASE_URL in test environment', log: 'Error: env PORTAL_BASE_URL is not defined (tests/e2e/setup.ts:12)' },
  ],
  wf_dev_preview: [
    { stepIndex: 1, category: 'configuration', summary: 'Docker build failed: base image tag not found', log: 'manifest for node:22.3-alpine not found: manifest unknown' },
  ],
  wf_contract_review: [
    { stepIndex: 2, category: 'llm-output', summary: 'Renewal date extracted in non-ISO format', log: 'ValidationError: "renewal_date" must match YYYY-MM-DD, got "1st of March"' },
  ],
  default: [{ stepIndex: 1, category: 'upstream-outage', summary: 'Upstream service returned 502 Bad Gateway', log: 'HTTP 502 Bad Gateway from upstream' }],
};

/** Minutes between generated runs (approximates each workflow's cadence). */
const CADENCE: Record<string, number> = {
  wf_invoice_sync: 15,
  wf_lead_enrich: 11,
  wf_support_triage: 7,
  wf_nightly_etl: 1440,
  wf_shipment_alerts: 60,
  wf_release_pipeline: 190,
  wf_po_approval: 95,
  wf_research_agent: 10080,
  wf_onboarding: 1300,
  wf_inventory_sync: 5,
  wf_churn_scoring: 10080,
  wf_contract_review: 140,
  wf_payment_reconcile: 1440,
  wf_dev_preview: 75,
};

const FAIL_RATE: Record<Workflow['status'], number> = { failing: 0.38, degraded: 0.16, healthy: 0.035, paused: 0.08 };
const TRIGGERS: Execution['trigger'][] = ['schedule', 'webhook', 'event', 'manual'];

function generate(): Execution[] {
  const rand = seeded(20251128);
  const out: Execution[] = [];

  for (const wf of WORKFLOWS) {
    const cadence = CADENCE[wf.id] ?? 60;
    const count = Math.min(28, Math.max(4, Math.floor((7 * 1440) / cadence)));
    const firstOffset = Math.max(1, Math.round((DEMO_NOW - new Date(wf.lastExecutionAt).getTime()) / 60000));
    const templates = ERRORS[wf.id] ?? ERRORS.default!;

    for (let i = 0; i < count; i++) {
      const offsetMin = firstOffset + i * cadence + Math.floor(rand() * Math.min(cadence * 0.2, 30));
      const startedAt = new Date(DEMO_NOW - offsetMin * 60_000);
      // Make the most recent run of a failing workflow a failure so the story is coherent.
      const failed = wf.status === 'failing' && i === 0 ? true : rand() < FAIL_RATE[wf.status];
      const warning = !failed && rand() < 0.06;
      const running = i === 0 && wf.id === 'wf_support_triage';
      const status: ExecutionStatus = running ? 'running' : failed ? 'failed' : warning ? 'warning' : 'success';
      const err = failed ? templates[Math.floor(rand() * templates.length)]! : undefined;

      const jitter = 0.55 + rand() * 0.9;
      let duration = Math.round(wf.avgDurationMs * jitter * (failed && err?.category === 'timeout' ? 1.8 : 1));

      const steps: StepResult[] = [];
      const logs: LogLine[] = [];
      let t = startedAt.getTime();
      const lastStep = err ? err.stepIndex : running ? Math.min(2, wf.steps.length - 1) : wf.steps.length - 1;
      const weights = wf.steps.map(() => 0.4 + rand());
      const wsum = weights.reduce((a, b) => a + b, 0);

      logs.push({ ts: new Date(t).toISOString(), level: 'info', message: `Execution started (trigger: ${wf.schedule})` });
      wf.steps.forEach((step, idx) => {
        if (idx > lastStep) {
          steps.push({ stepId: step.id, name: step.name, status: running ? 'running' : 'cancelled', durationMs: 0, startedAt: new Date(t).toISOString(), message: running ? 'Pending' : 'Skipped after upstream failure' });
          return;
        }
        const d = Math.round((duration * weights[idx]!) / wsum);
        const isFail = err && idx === err.stepIndex;
        const isWarn = warning && idx === wf.steps.length - 1;
        const st: ExecutionStatus = isFail ? 'failed' : running && idx === lastStep ? 'running' : isWarn ? 'warning' : 'success';
        steps.push({ stepId: step.id, name: step.name, status: st, durationMs: d, startedAt: new Date(t).toISOString(), message: isFail ? err!.summary : isWarn ? 'Completed with retries (2 attempts)' : undefined });
        logs.push({ ts: new Date(t).toISOString(), level: 'debug', message: `[${step.name}] started` });
        t += d;
        if (isFail) {
          logs.push({ ts: new Date(t).toISOString(), level: 'error', message: `[${step.name}] ${err!.log}` });
        } else if (isWarn) {
          logs.push({ ts: new Date(t).toISOString(), level: 'warn', message: `[${step.name}] transient error, retried successfully` });
        } else if (st === 'success') {
          logs.push({ ts: new Date(t).toISOString(), level: 'info', message: `[${step.name}] completed in ${d}ms` });
        }
      });
      if (running) duration = t - startedAt.getTime();
      logs.push({
        ts: new Date(t).toISOString(),
        level: failed ? 'error' : warning ? 'warn' : 'info',
        message: running ? 'Execution in progress…' : failed ? 'Execution failed' : 'Execution finished',
      });

      out.push({
        id: `ex_${wf.id.slice(3, 9)}_${(1000 + i * 7 + Math.floor(rand() * 7)).toString(36)}${i}`,
        workflowId: wf.id,
        workflowName: wf.name,
        platform: wf.platform,
        status,
        trigger: wf.schedule.startsWith('On') ? (rand() < 0.5 ? 'webhook' : 'event') : rand() < 0.04 ? 'manual' : TRIGGERS[0]!,
        startedAt: startedAt.toISOString(),
        durationMs: duration,
        errorSummary: err?.summary,
        errorCategory: err?.category,
        steps,
        logs,
      });
    }
  }

  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export const EXECUTIONS: Execution[] = generate();
