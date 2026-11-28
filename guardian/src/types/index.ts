/**
 * Domain types for GUARDIAN.
 * These mirror the shape the Phase 2 API is expected to return, so pages
 * can switch from mock data to real data without changing components.
 */

export type PlatformId = 'n8n' | 'zapier' | 'make' | 'airflow' | 'github-actions' | 'power-automate' | 'langgraph' | 'custom-agent';

export interface Platform {
  id: PlatformId;
  name: string;
  kind: 'workflow' | 'orchestrator' | 'ci' | 'ai-agent';
  /** Short two-letter mark used in place of third-party logos. */
  mark: string;
  color: string;
}

export type WorkflowStatus = 'healthy' | 'degraded' | 'failing' | 'paused';
export type ExecutionStatus = 'success' | 'failed' | 'running' | 'warning' | 'cancelled';
export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type Environment = 'production' | 'staging' | 'development';

export type ErrorCategory =
  | 'authentication'
  | 'rate-limit'
  | 'timeout'
  | 'schema-mismatch'
  | 'upstream-outage'
  | 'data-validation'
  | 'llm-output'
  | 'configuration';

export interface WorkflowStep {
  id: string;
  name: string;
  type: 'trigger' | 'action' | 'transform' | 'condition' | 'ai' | 'http';
  service: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  platform: PlatformId;
  status: WorkflowStatus;
  environment: Environment;
  owner: string;
  team: string;
  tags: string[];
  schedule: string;
  lastExecutionAt: string;
  successCount: number;
  failureCount: number;
  avgDurationMs: number;
  p95DurationMs: number;
  /** 0–100 composite score. */
  healthScore: number;
  steps: WorkflowStep[];
  createdAt: string;
}

export interface StepResult {
  stepId: string;
  name: string;
  status: ExecutionStatus;
  durationMs: number;
  startedAt: string;
  message?: string;
}

export interface Execution {
  id: string;
  workflowId: string;
  workflowName: string;
  platform: PlatformId;
  status: ExecutionStatus;
  trigger: 'schedule' | 'webhook' | 'manual' | 'event';
  startedAt: string;
  durationMs: number;
  errorSummary?: string;
  errorCategory?: ErrorCategory;
  steps: StepResult[];
  logs: LogLine[];
}

export interface LogLine {
  ts: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
}

export type IssueStatus = 'open' | 'awaiting-approval' | 'approved' | 'rejected' | 'resolved';

export interface RecoveryAction {
  id: string;
  title: string;
  description: string;
  risk: 'low' | 'medium' | 'high';
  /** Whether a human must approve before (simulated) execution. */
  requiresApproval: boolean;
  estimatedImpact: string;
}

export interface Issue {
  id: string;
  title: string;
  workflowId: string;
  workflowName: string;
  platform: PlatformId;
  severity: Severity;
  category: ErrorCategory;
  status: IssueStatus;
  detectedAt: string;
  occurrences: number;
  affectedExecutions: string[];
  summary: string;
  rootCause: {
    hypothesis: string;
    confidence: number;
    evidence: string[];
  };
  recoveryActions: RecoveryAction[];
  decision?: ApprovalDecision;
}

export interface ApprovalDecision {
  actionId: string;
  outcome: 'approved' | 'rejected';
  decidedBy: string;
  decidedAt: string;
  note?: string;
}

export type InsightKind = 'performance' | 'failure-pattern' | 'reliability' | 'improvement';

export interface Insight {
  id: string;
  kind: InsightKind;
  title: string;
  summary: string;
  detail: string;
  impact: 'high' | 'medium' | 'low';
  confidence: number;
  workflowIds: string[];
  metric?: { label: string; value: string; trend: 'up' | 'down' | 'flat'; good: boolean };
  recommendations: string[];
  createdAt: string;
}

export type ActivityKind = 'execution-failed' | 'issue-detected' | 'approval-requested' | 'approval-decided' | 'workflow-recovered' | 'workflow-added';

export interface Activity {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: string;
  href?: string;
}

export interface DailyStat {
  date: string;
  success: number;
  failed: number;
  warning: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Operator' | 'Viewer';
  title?: string;
  timezone: string;
}

export type ThemePreference = 'dark' | 'light' | 'system';

export interface Preferences {
  theme: ThemePreference;
  density: 'comfortable' | 'compact';
  reduceMotion: boolean;
  notifications: {
    emailCritical: boolean;
    emailDigest: boolean;
    approvalRequests: boolean;
    weeklyReport: boolean;
    inAppAll: boolean;
    slackWebhook: string;
  };
  workspace: {
    name: string;
    slug: string;
    defaultEnvironment: Environment;
    retentionDays: number;
    region: string;
  };
  security: {
    mfaEnabled: boolean;
    sessionTimeoutMins: number;
    requireApprovalForAll: boolean;
  };
}
