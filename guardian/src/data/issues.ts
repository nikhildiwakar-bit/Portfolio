import type { Issue } from '@/types';
import { EXECUTIONS } from './executions';
import { minsAgo } from './workflows';

/**
 * DEMO DATA. Detected issues, root-cause hypotheses and recovery actions
 * are hand-written examples. In Phase 1 no analysis engine runs and no
 * recovery action is ever executed against a real system.
 */

const failedFor = (wfId: string, n = 5) =>
  EXECUTIONS.filter((e) => e.workflowId === wfId && e.status === 'failed')
    .slice(0, n)
    .map((e) => e.id);

export const ISSUES: Issue[] = [
  {
    id: 'iss_1042',
    title: 'Ledger API authentication failures',
    workflowId: 'wf_invoice_sync',
    workflowName: 'Invoice sync to ledger',
    platform: 'n8n',
    severity: 'critical',
    category: 'authentication',
    status: 'awaiting-approval',
    detectedAt: minsAgo(52),
    occurrences: 14,
    affectedExecutions: failedFor('wf_invoice_sync'),
    summary: 'Recent runs failed at "Post journal entry" with HTTP 401. Approved invoices are queuing and will not reach the ledger until the credential is refreshed.',
    rootCause: {
      hypothesis: 'The OAuth refresh token for the Ledger API connection expired; the workflow keeps reusing a cached access token.',
      confidence: 0.86,
      evidence: [
        'Consecutive failures, all at the same step with an identical 401 "invalid_token" response.',
        'Failures began about 90 days after the credential was created (typical refresh-token lifetime).',
        'Other steps calling the Billing API succeed, ruling out a network outage.',
      ],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Request credential re-authorisation', description: 'Notify the connection owner to re-authorise the Ledger API connection.', risk: 'low', requiresApproval: false, estimatedImpact: 'Unblocks the workflow once the owner completes OAuth.' },
      { id: 'ra_2', title: 'Pause workflow and queue invoices', description: 'Pause scheduled runs to stop error noise; invoices remain queued in the billing system.', risk: 'low', requiresApproval: true, estimatedImpact: 'Stops repeated failed runs. No data loss.' },
    ],
  },
  {
    id: 'iss_1043',
    title: 'Journal entry totals do not balance',
    workflowId: 'wf_invoice_sync',
    workflowName: 'Invoice sync to ledger',
    platform: 'n8n',
    severity: 'medium',
    category: 'data-validation',
    status: 'open',
    detectedAt: minsAgo(6 * 60),
    occurrences: 3,
    affectedExecutions: failedFor('wf_invoice_sync', 3),
    summary: 'A few batches fail validation because debit and credit totals differ by 0.01.',
    rootCause: {
      hypothesis: 'Rounding is applied per line item instead of once per invoice.',
      confidence: 0.67,
      evidence: ['Differences are always exactly 0.01.', 'Only invoices with several line items are affected.'],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Round once per invoice', description: 'Change the mapping step to round totals once per invoice.', risk: 'low', requiresApproval: true, estimatedImpact: 'Removes the validation failures.' },
    ],
  },
];
