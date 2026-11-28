import type { ReactNode } from 'react';
import { cn, titleCase } from '@/lib/utils';
import type { ExecutionStatus, IssueStatus, Severity, WorkflowStatus } from '@/types';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-fg-muted ring-line',
  accent: 'bg-accent/10 text-accent ring-accent/25',
  success: 'bg-success/10 text-success ring-success/25',
  warning: 'bg-warning/10 text-warning ring-warning/25',
  danger: 'bg-danger/10 text-danger ring-danger/25',
  info: 'bg-info/10 text-info ring-info/25',
};

const dots: Record<Tone, string> = {
  neutral: 'bg-fg-subtle',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dots[tone])} aria-hidden />}
      {children}
    </span>
  );
}

export const WORKFLOW_STATUS_TONE: Record<WorkflowStatus, Tone> = { healthy: 'success', degraded: 'warning', failing: 'danger', paused: 'neutral' };
export const EXECUTION_STATUS_TONE: Record<ExecutionStatus, Tone> = { success: 'success', failed: 'danger', running: 'info', warning: 'warning', cancelled: 'neutral' };
export const SEVERITY_TONE: Record<Severity, Tone> = { critical: 'danger', high: 'warning', medium: 'info', low: 'neutral' };
export const ISSUE_STATUS_TONE: Record<IssueStatus, Tone> = { open: 'danger', 'awaiting-approval': 'warning', approved: 'accent', rejected: 'neutral', resolved: 'success' };

export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
  return (
    <Badge tone={WORKFLOW_STATUS_TONE[status]} dot>
      {titleCase(status)}
    </Badge>
  );
}

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  return (
    <Badge tone={EXECUTION_STATUS_TONE[status]} dot>
      {status === 'warning' ? 'Warning' : titleCase(status)}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge tone={SEVERITY_TONE[severity]}>{titleCase(severity)}</Badge>;
}

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return (
    <Badge tone={ISSUE_STATUS_TONE[status]} dot>
      {titleCase(status)}
    </Badge>
  );
}
