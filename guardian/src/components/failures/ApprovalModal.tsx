import { useEffect, useState } from 'react';
import { CheckCircle2, CircleDashed, FlaskConical, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Textarea } from '@/components/ui/Form';
import { Badge } from '@/components/ui/Badge';
import type { Issue, RecoveryAction } from '@/types';

const RISK_TONE = { low: 'success', medium: 'warning', high: 'danger' } as const;

/**
 * Human approval dialog.
 * Approving runs a *dry-run simulation* in the browser only. No request is
 * sent and no external system is touched in Phase 1.
 */
export function ApprovalModal({
  open,
  onClose,
  issue,
  action,
  mode,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  issue: Issue;
  action: RecoveryAction;
  mode: 'approve' | 'reject';
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string>();
  const [phase, setPhase] = useState<'form' | 'simulating' | 'done'>('form');
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setNote('');
      setAck(false);
      setError(undefined);
      setPhase('form');
      setStep(0);
    }
  }, [open]);

  const SIM_STEPS = ['Validate approval and policy (simulated)', `Plan: ${action.title}`, 'Dry run — no external calls made', 'Record decision in audit log (local)'];

  useEffect(() => {
    if (phase !== 'simulating') return;
    if (step >= SIM_STEPS.length) {
      setPhase('done');
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), 550);
    return () => clearTimeout(t);
  }, [phase, step, SIM_STEPS.length]);

  const submit = () => {
    if (mode === 'reject' && note.trim().length < 5) {
      setError('Please give a reason (at least 5 characters) so the team understands the decision.');
      return;
    }
    if (mode === 'approve' && !ack) {
      setError('Please confirm you understand this is a simulation.');
      return;
    }
    setError(undefined);
    onConfirm(note.trim());
    if (mode === 'approve') setPhase('simulating');
    else onClose();
  };

  const busy = phase === 'simulating';

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={phase === 'form' ? (mode === 'approve' ? 'Approve recovery action' : 'Reject recovery action') : phase === 'done' ? 'Simulation complete' : 'Running simulation…'}
      description={phase === 'form' ? `${issue.title} · ${issue.workflowName}` : undefined}
      footer={
        phase === 'form' ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant={mode === 'approve' ? 'primary' : 'danger'} onClick={submit}>
              {mode === 'approve' ? 'Approve & simulate' : 'Reject action'}
            </Button>
          </>
        ) : (
          <Button onClick={onClose} disabled={busy}>
            {busy ? 'Please wait…' : 'Done'}
          </Button>
        )
      }
    >
      {phase === 'form' ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-surface-2 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-fg">{action.title}</p>
              <Badge tone={RISK_TONE[action.risk]}>{action.risk} risk</Badge>
            </div>
            <p className="mt-1.5 text-sm text-fg-muted">{action.description}</p>
            <p className="mt-2 text-xs text-fg-subtle">Expected impact: {action.estimatedImpact}</p>
          </div>
          <div className="flex gap-2.5 rounded-lg border border-dashed border-warning/40 bg-warning/5 p-3 text-xs text-fg-muted" role="note">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <p>
              <span className="font-medium text-warning">Simulated in Phase 1.</span> Your decision is recorded in this browser only. GUARDIAN will not contact {issue.workflowName.toLowerCase().includes('agent') ? 'the agent' : 'the automation platform'} or change any system.
            </p>
          </div>
          <Field label={mode === 'reject' ? 'Reason for rejection' : 'Note (optional)'} error={mode === 'reject' ? error : undefined}>
            {(id, d, invalid) => <Textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={d} invalid={invalid} placeholder={mode === 'reject' ? 'e.g. Vendor is fixing this upstream next week' : 'Context for the audit log'} />}
          </Field>
          {mode === 'approve' && (
            <div>
              <Checkbox checked={ack} onChange={setAck} label="I understand this approval runs a simulation only and no real action will be executed." />
              {error && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <ol className="space-y-3" aria-live="polite">
            {SIM_STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm">
                {i < step ? <CheckCircle2 className="h-4 w-4 text-success" aria-hidden /> : i === step && busy ? <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden /> : <CircleDashed className="h-4 w-4 text-fg-subtle" aria-hidden />}
                <span className={i <= step ? 'text-fg' : 'text-fg-subtle'}>{s}</span>
              </li>
            ))}
          </ol>
          {phase === 'done' && <p className="mt-5 rounded-lg border border-line bg-surface-2 p-3 text-xs text-fg-muted">Approval recorded. In Phase 2, the action would now be queued for the server-side executor with policy checks and a full audit trail. Nothing was executed.</p>}
        </div>
      )}
    </Modal>
  );
}
