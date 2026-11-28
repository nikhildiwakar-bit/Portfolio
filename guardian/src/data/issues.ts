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
    summary: 'Every run since 09:15 has failed at "Post journal entry" with HTTP 401. Approved invoices are queuing and will not reach the ledger until the credential is refreshed.',
    rootCause: {
      hypothesis: 'The OAuth refresh token for the Ledger API connection expired; the workflow keeps reusing a cached access token.',
      confidence: 0.86,
      evidence: [
        '14 consecutive failures, all at the same step with identical 401 "invalid_token" response.',
        'Failures began exactly 90 days after the credential was created (typical refresh-token lifetime).',
        'Other steps calling the Billing API succeed, ruling out a network outage.',
      ],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Request credential re-authorisation', description: 'Notify the connection owner (Priya Raman) to re-authorise the Ledger API connection.', risk: 'low', requiresApproval: false, estimatedImpact: 'Unblocks the workflow once the owner completes OAuth.' },
      { id: 'ra_2', title: 'Pause workflow and queue invoices', description: 'Pause scheduled runs to stop error noise; invoices remain queued in the billing system.', risk: 'low', requiresApproval: true, estimatedImpact: 'Stops ~4 failed runs/hour. No data loss.' },
      { id: 'ra_3', title: 'Replay failed executions after fix', description: 'Re-run the 14 failed executions in order once authentication succeeds.', risk: 'medium', requiresApproval: true, estimatedImpact: 'Posts ~210 delayed journal entries. Idempotency key prevents duplicates.' },
    ],
  },
  {
    id: 'iss_1041',
    title: 'LLM output failing schema validation',
    workflowId: 'wf_support_triage',
    workflowName: 'Support ticket triage agent',
    platform: 'langgraph',
    severity: 'high',
    category: 'llm-output',
    status: 'awaiting-approval',
    detectedAt: minsAgo(3 * 60 + 10),
    occurrences: 37,
    affectedExecutions: failedFor('wf_support_triage'),
    summary: 'About 4% of classification responses omit the required "priority" field, causing the run to fail before an internal note is posted.',
    rootCause: {
      hypothesis: 'A recent prompt change removed the explicit output example; the model intermittently drops optional-looking fields.',
      confidence: 0.71,
      evidence: [
        'Failure rate rose from 0.6% to 4.1% after prompt version v14 was deployed.',
        'All failing outputs are valid JSON but are missing "priority".',
        'Tickets with very short bodies are 3× more likely to fail.',
      ],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Roll back prompt to v13', description: 'Restore the previous prompt version that included a full JSON example.', risk: 'medium', requiresApproval: true, estimatedImpact: 'Expected failure rate back to <1%.' },
      { id: 'ra_2', title: 'Add default priority fallback', description: 'Set priority = "normal" when missing and flag the ticket for review.', risk: 'low', requiresApproval: true, estimatedImpact: 'Eliminates hard failures; some tickets mis-prioritised.' },
    ],
  },
  {
    id: 'iss_1039',
    title: 'Carrier API rate limiting',
    workflowId: 'wf_shipment_alerts',
    workflowName: 'Delayed shipment alerts',
    platform: 'make',
    severity: 'medium',
    category: 'rate-limit',
    status: 'open',
    detectedAt: minsAgo(9 * 60),
    occurrences: 11,
    affectedExecutions: failedFor('wf_shipment_alerts'),
    summary: 'Hourly runs that check more than 120 shipments receive HTTP 429 from the carrier tracking API.',
    rootCause: {
      hypothesis: 'Shipment volume grew 35% this month and the workflow issues one tracking request per shipment without batching.',
      confidence: 0.78,
      evidence: ['429 responses only occur on runs with >120 shipments.', 'Retry-After header consistently 60s.', 'Peak hours (14:00–17:00 UTC) account for 9 of 11 failures.'],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Switch to batch tracking endpoint', description: 'Use the carrier batch endpoint (50 shipments per request).', risk: 'medium', requiresApproval: true, estimatedImpact: 'Reduces requests by ~95%.' },
      { id: 'ra_2', title: 'Add exponential backoff', description: 'Respect Retry-After and back off on 429 responses.', risk: 'low', requiresApproval: true, estimatedImpact: 'Runs take longer but complete.' },
    ],
  },
  {
    id: 'iss_1037',
    title: 'Bank feed schema change',
    workflowId: 'wf_payment_reconcile',
    workflowName: 'Payment reconciliation',
    platform: 'zapier',
    severity: 'high',
    category: 'schema-mismatch',
    status: 'awaiting-approval',
    detectedAt: minsAgo(26 * 60),
    occurrences: 3,
    affectedExecutions: failedFor('wf_payment_reconcile'),
    summary: 'The bank feed now returns "amount" as a formatted string, breaking numeric comparison in the matching step.',
    rootCause: {
      hypothesis: 'The bank provider changed its export format without a version bump.',
      confidence: 0.92,
      evidence: ['Sample payload shows "amount": "1,204.50" (string with thousands separator).', 'Previous payloads used numeric 1204.5.', 'Failures started on the same day for all accounts.'],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Normalise amount field', description: 'Insert a transform step that parses formatted strings into numbers.', risk: 'low', requiresApproval: true, estimatedImpact: 'Restores matching for all accounts.' },
    ],
  },
  {
    id: 'iss_1035',
    title: 'Research agent tool outages',
    workflowId: 'wf_research_agent',
    workflowName: 'Competitor research agent',
    platform: 'custom-agent',
    severity: 'medium',
    category: 'upstream-outage',
    status: 'open',
    detectedAt: minsAgo(3 * 1440 + 100),
    occurrences: 4,
    affectedExecutions: failedFor('wf_research_agent'),
    summary: 'The agent aborts its plan when more than half of its browsing calls fail, producing no digest.',
    rootCause: {
      hypothesis: 'The agent has no partial-result strategy; transient 503s from sources abort the whole run.',
      confidence: 0.64,
      evidence: ['7 of 12 sources returned 503 during the failing window.', 'Successful runs had ≤2 source failures.'],
    },
    recoveryActions: [
      { id: 'ra_1', title: 'Allow partial digests', description: 'Publish a digest with available sources and list the unreachable ones.', risk: 'low', requiresApproval: true, estimatedImpact: 'Weekly digest always delivered.' },
      { id: 'ra_2', title: 'Re-run with reduced source list', description: 'Re-run the last failed execution using the 5 sources that responded.', risk: 'low', requiresApproval: true, estimatedImpact: 'Produces this week’s digest.' },
    ],
  },
  {
    id: 'iss_1033',
    title: 'Vector store retrieval timeouts',
    workflowId: 'wf_support_triage',
    workflowName: 'Support ticket triage agent',
    platform: 'langgraph',
    severity: 'low',
    category: 'timeout',
    status: 'open',
    detectedAt: minsAgo(2 * 1440),
    occurrences: 9,
    affectedExecutions: failedFor('wf_support_triage', 3),
    summary: 'Occasional retrieval timeouts during index rebuild windows.',
    rootCause: {
      hypothesis: 'Nightly index rebuild competes with live queries between 01:00 and 01:20 UTC.',
      confidence: 0.58,
      evidence: ['8 of 9 timeouts occurred between 01:00–01:20 UTC.'],
    },
    recoveryActions: [{ id: 'ra_1', title: 'Shift index rebuild window', description: 'Move rebuild to the lowest-traffic hour (04:00 UTC).', risk: 'low', requiresApproval: true, estimatedImpact: 'Removes overlap with live traffic.' }],
  },
  {
    id: 'iss_1030',
    title: 'Release pipeline missing environment variable',
    workflowId: 'wf_release_pipeline',
    workflowName: 'Release pipeline (web app)',
    platform: 'github-actions',
    severity: 'medium',
    category: 'configuration',
    status: 'resolved',
    detectedAt: minsAgo(4 * 1440),
    occurrences: 2,
    affectedExecutions: failedFor('wf_release_pipeline', 2),
    summary: 'E2E stage failed because PORTAL_BASE_URL was removed from repository variables.',
    rootCause: { hypothesis: 'Variable deleted during a settings clean-up.', confidence: 0.95, evidence: ['Audit log shows variable deletion 10 minutes before first failure.'] },
    recoveryActions: [{ id: 'ra_1', title: 'Restore repository variable', description: 'Re-add PORTAL_BASE_URL with the previous value.', risk: 'low', requiresApproval: true, estimatedImpact: 'Pipeline green.' }],
    decision: { actionId: 'ra_1', outcome: 'approved', decidedBy: 'Hannah Kim', decidedAt: minsAgo(4 * 1440 - 40), note: 'Restored manually; simulated action recorded.' },
  },
  {
    id: 'iss_1028',
    title: 'Storefront bulk update timeouts',
    workflowId: 'wf_inventory_sync',
    workflowName: 'Inventory level sync',
    platform: 'make',
    severity: 'low',
    category: 'timeout',
    status: 'rejected',
    detectedAt: minsAgo(5 * 1440),
    occurrences: 6,
    affectedExecutions: failedFor('wf_inventory_sync', 3),
    summary: 'Bulk updates with more than 500 SKUs time out after 30s.',
    rootCause: { hypothesis: 'Payload size grows with catalogue; endpoint limit is 30s.', confidence: 0.69, evidence: ['Timeouts only on runs with >500 changed SKUs.'] },
    recoveryActions: [{ id: 'ra_1', title: 'Chunk updates into batches of 200', description: 'Split bulk updates into smaller requests.', risk: 'low', requiresApproval: true, estimatedImpact: 'Avoids timeouts.' }],
    decision: { actionId: 'ra_1', outcome: 'rejected', decidedBy: 'Sofia Martins', decidedAt: minsAgo(5 * 1440 - 120), note: 'Vendor raising the timeout next week; revisit then.' },
  },
];
