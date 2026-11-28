/**
 * GUARDIAN data-access layer.
 *
 * Phase 1: every function resolves demo data from `src/data` after a short
 * simulated network delay. Components only talk to this module, so Phase 2
 * can replace these bodies with real HTTP calls (e.g. `fetch('/api/v1/…')`)
 * without changing any page.
 *
 * Nothing in this file contacts an external system.
 */
import type { DailyStat, Execution, ExecutionStatus, Insight, Issue, PlatformId, Workflow, WorkflowStatus } from '@/types';
import { WORKFLOWS, workflowById } from '@/data/workflows';
import { EXECUTIONS } from '@/data/executions';
import { INSIGHTS, ACTIVITY, DAILY_STATS } from '@/data/insights';
import { ISSUES } from '@/data/issues';
import { env } from '@/config/env';
import { sleep } from '@/lib/utils';

export const IS_DEMO = env.useMockApi;

const latency = () => sleep(180 + Math.random() * 220);

export interface WorkflowQuery {
  search?: string;
  status?: WorkflowStatus | 'all';
  platform?: PlatformId | 'all';
  environment?: Workflow['environment'] | 'all';
}

export async function listWorkflows(q: WorkflowQuery = {}): Promise<Workflow[]> {
  await latency();
  const term = q.search?.trim().toLowerCase();
  return WORKFLOWS.filter((w) => {
    if (q.status && q.status !== 'all' && w.status !== q.status) return false;
    if (q.platform && q.platform !== 'all' && w.platform !== q.platform) return false;
    if (q.environment && q.environment !== 'all' && w.environment !== q.environment) return false;
    if (term && ![w.name, w.owner, w.team, w.id, ...w.tags].some((v) => v.toLowerCase().includes(term))) return false;
    return true;
  });
}

export async function getWorkflow(id: string): Promise<Workflow | undefined> {
  await latency();
  return workflowById(id);
}

export interface ExecutionQuery {
  workflowId?: string;
  status?: ExecutionStatus | 'all';
  platform?: PlatformId | 'all';
  search?: string;
  /** Only executions started within the last N hours. */
  sinceHours?: number;
}

export async function listExecutions(q: ExecutionQuery = {}): Promise<Execution[]> {
  await latency();
  const term = q.search?.trim().toLowerCase();
  const since = q.sinceHours ? Date.now() - q.sinceHours * 3600_000 : 0;
  return EXECUTIONS.filter((e) => {
    if (q.workflowId && e.workflowId !== q.workflowId) return false;
    if (q.status && q.status !== 'all' && e.status !== q.status) return false;
    if (q.platform && q.platform !== 'all' && e.platform !== q.platform) return false;
    if (since && new Date(e.startedAt).getTime() < since) return false;
    if (term && ![e.id, e.workflowName, e.errorSummary ?? ''].some((v) => v.toLowerCase().includes(term))) return false;
    return true;
  });
}

export async function getExecution(id: string): Promise<Execution | undefined> {
  await latency();
  return EXECUTIONS.find((e) => e.id === id);
}

export async function listIssues(): Promise<Issue[]> {
  await latency();
  return ISSUES;
}

export async function listInsights(): Promise<Insight[]> {
  await latency();
  return INSIGHTS;
}

export async function getActivity() {
  await latency();
  return ACTIVITY;
}

export async function getDailyStats(days = 30): Promise<DailyStat[]> {
  await latency();
  return DAILY_STATS.slice(-days);
}

export interface Overview {
  totalWorkflows: number;
  activeWorkflows: number;
  successful: number;
  failed: number;
  pendingApprovals: number;
  openIssues: number;
  successRate: number;
  statusBreakdown: Record<WorkflowStatus, number>;
}

export async function getOverview(issues: Issue[]): Promise<Overview> {
  await latency();
  const successful = WORKFLOWS.reduce((a, w) => a + w.successCount, 0);
  const failed = WORKFLOWS.reduce((a, w) => a + w.failureCount, 0);
  const statusBreakdown = { healthy: 0, degraded: 0, failing: 0, paused: 0 } as Record<WorkflowStatus, number>;
  WORKFLOWS.forEach((w) => statusBreakdown[w.status]++);
  return {
    totalWorkflows: WORKFLOWS.length,
    activeWorkflows: WORKFLOWS.length - statusBreakdown.paused,
    successful,
    failed,
    pendingApprovals: issues.filter((i) => i.status === 'awaiting-approval').length,
    openIssues: issues.filter((i) => i.status === 'open' || i.status === 'awaiting-approval').length,
    successRate: (successful / (successful + failed)) * 100,
    statusBreakdown,
  };
}
