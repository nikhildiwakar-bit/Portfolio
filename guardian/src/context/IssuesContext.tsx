import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import type { ApprovalDecision, Issue } from '@/types';
import { listIssues } from '@/services/api';
import { useQuery } from '@/hooks/useQuery';
import { useLocalStorage } from '@/hooks/useLocalStorage';

/**
 * Holds issue state and human approval decisions.
 *
 * Phase 1 safety guarantee: approving a recovery action ONLY records the
 * decision locally (in this browser). No external system is called and no
 * workflow is modified. Phase 2 will route approved actions through a
 * server-side executor with audit logging and policy checks.
 */

type Decisions = Record<string, ApprovalDecision>;

interface IssuesState {
  issues: Issue[];
  loading: boolean;
  error: Error | null;
  refetch: () => void;
  decide: (issueId: string, decision: ApprovalDecision) => void;
  resolve: (issueId: string) => void;
  resetDemo: () => void;
}

const IssuesContext = createContext<IssuesState | null>(null);

export function IssuesProvider({ children }: { children: ReactNode }) {
  const [decisions, setDecisions] = useLocalStorage<Decisions>('guardian.decisions', {});
  const [resolved, setResolved] = useLocalStorage<string[]>('guardian.resolved', []);

  const { data: base, loading, error, refetch } = useQuery(() => listIssues(), []);

  const issues = useMemo<Issue[]>(
    () =>
      (base ?? []).map((i) => {
        const d = decisions[i.id];
        if (resolved.includes(i.id)) return { ...i, status: 'resolved', decision: d ?? i.decision };
        if (d) return { ...i, decision: d, status: d.outcome === 'approved' ? 'approved' : 'rejected' };
        return i;
      }),
    [base, decisions, resolved],
  );

  const decide = useCallback((issueId: string, decision: ApprovalDecision) => setDecisions((d) => ({ ...d, [issueId]: decision })), [setDecisions]);
  const resolve = useCallback((issueId: string) => setResolved((r) => (r.includes(issueId) ? r : [...r, issueId])), [setResolved]);
  const resetDemo = useCallback(() => {
    setDecisions({});
    setResolved([]);
  }, [setDecisions, setResolved]);

  const value = useMemo(() => ({ issues, loading, error, refetch, decide, resolve, resetDemo }), [issues, loading, error, refetch, decide, resolve, resetDemo]);
  return <IssuesContext.Provider value={value}>{children}</IssuesContext.Provider>;
}

export function useIssues() {
  const ctx = useContext(IssuesContext);
  if (!ctx) throw new Error('useIssues must be used within IssuesProvider');
  return ctx;
}
