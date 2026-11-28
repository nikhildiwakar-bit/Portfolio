import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { CheckCircle2, CircleAlert, CirclePause, XCircle } from 'lucide-react';
import type { DailyStat, Execution, WorkflowStatus } from '@/types';
import { cn, formatDuration, formatNumber, formatDateTime } from '@/lib/utils';

/**
 * Chart conventions (see README → Design system):
 * - Colours come from CSS tokens so light/dark both work.
 * - Single-series charts need no legend; the card title names the series.
 * - Status colours always ship with an icon + text label (never colour alone),
 *   because red/amber cannot be fully separated for colour-blind readers.
 */
const token = (name: string) => `rgb(var(--${name}))`;

const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' });

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium text-fg">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-fg-muted">
            {r.color && <span className="h-2 w-2 rounded-sm" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="font-medium tabular text-fg">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function VolumeChart({ data, height = 240 }: { data: DailyStat[]; height?: number }) {
  const rows = data.map((d) => ({ ...d, total: d.success + d.warning + d.failed }));
  return (
    <div style={{ height }} role="img" aria-label={`Daily execution volume over ${data.length} days`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="volFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={token('accent')} stopOpacity={0.22} />
              <stop offset="100%" stopColor={token('accent')} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={28} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => formatNumber(v)} />
          <Tooltip
            cursor={{ stroke: token('line-strong'), strokeWidth: 1 }}
            content={({ active, payload }: TooltipProps<number, string>) => {
              const p = payload?.[0]?.payload as (DailyStat & { total: number }) | undefined;
              if (!active || !p) return null;
              return (
                <TooltipBox
                  title={shortDate(p.date)}
                  rows={[
                    { label: 'Total runs', value: formatNumber(p.total) },
                    { label: 'Succeeded', value: formatNumber(p.success + p.warning) },
                    { label: 'Failed', value: formatNumber(p.failed) },
                  ]}
                />
              );
            }}
          />
          <Area type="monotone" dataKey="total" stroke={token('accent')} strokeWidth={2} fill="url(#volFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: token('surface') }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FailureTrendChart({ data, height = 240 }: { data: DailyStat[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`Daily failed executions over ${data.length} days`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={28} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: token('surface-3'), opacity: 0.6 }}
            content={({ active, payload }: TooltipProps<number, string>) => {
              const p = payload?.[0]?.payload as DailyStat | undefined;
              if (!active || !p) return null;
              const total = p.success + p.warning + p.failed;
              return (
                <TooltipBox
                  title={shortDate(p.date)}
                  rows={[
                    { label: 'Failed runs', value: formatNumber(p.failed) },
                    { label: 'Failure rate', value: `${((p.failed / total) * 100).toFixed(2)}%` },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="failed" fill={token('danger')} radius={[3, 3, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({ data, height = 240 }: { data: { label: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label="Failures by error category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={118} />
          <Tooltip
            cursor={{ fill: token('surface-3'), opacity: 0.6 }}
            content={({ active, payload }: TooltipProps<number, string>) => {
              const p = payload?.[0]?.payload as { label: string; value: number } | undefined;
              if (!active || !p) return null;
              return <TooltipBox title={p.label} rows={[{ label: 'Failed executions', value: formatNumber(p.value) }]} />;
            }}
          />
          <Bar dataKey="value" fill={token('accent')} radius={[0, 4, 4, 0]} maxBarSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const EXEC_COLORS: Record<Execution['status'], string> = { success: 'success', failed: 'danger', warning: 'warning', running: 'info', cancelled: 'fg-subtle' };

/** Per-run duration bars (oldest → newest), coloured by outcome with hover detail. */
export function ExecutionDurationChart({ executions, height = 180 }: { executions: Execution[]; height?: number }) {
  const rows = [...executions].reverse().map((e) => ({ id: e.id, ms: e.durationMs, status: e.status, at: e.startedAt }));
  return (
    <div style={{ height }} role="img" aria-label="Duration of recent executions">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -4 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="id" hide />
          <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => formatDuration(v)} />
          <Tooltip
            cursor={{ fill: token('surface-3'), opacity: 0.6 }}
            content={({ active, payload }: TooltipProps<number, string>) => {
              const p = payload?.[0]?.payload as (typeof rows)[number] | undefined;
              if (!active || !p) return null;
              return <TooltipBox title={formatDateTime(p.at)} rows={[{ label: 'Duration', value: formatDuration(p.ms) }, { label: 'Outcome', value: p.status, color: token(EXEC_COLORS[p.status]) }]} />;
            }}
          />
          <Bar dataKey="ms" radius={[3, 3, 0, 0]} maxBarSize={16}>
            {rows.map((r) => (
              <Cell key={r.id} fill={token(EXEC_COLORS[r.status])} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const HEALTH_META: Record<WorkflowStatus, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  healthy: { label: 'Healthy', cls: 'bg-success', icon: CheckCircle2 },
  degraded: { label: 'Degraded', cls: 'bg-warning', icon: CircleAlert },
  failing: { label: 'Failing', cls: 'bg-danger', icon: XCircle },
  paused: { label: 'Paused', cls: 'bg-fg-subtle', icon: CirclePause },
};
const HEALTH_TEXT: Record<WorkflowStatus, string> = { healthy: 'text-success', degraded: 'text-warning', failing: 'text-danger', paused: 'text-fg-subtle' };

/** Segmented bar + labelled legend (identity never relies on colour alone). */
export function HealthBreakdown({ breakdown, onSelect }: { breakdown: Record<WorkflowStatus, number>; onSelect?: (s: WorkflowStatus) => void }) {
  const order: WorkflowStatus[] = ['healthy', 'degraded', 'failing', 'paused'];
  const total = order.reduce((a, s) => a + breakdown[s], 0) || 1;
  return (
    <div>
      <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {order.map((s) =>
          breakdown[s] ? <div key={s} className={cn('h-full first:rounded-l-full last:rounded-r-full', HEALTH_META[s].cls)} style={{ width: `${(breakdown[s] / total) * 100}%` }} title={`${HEALTH_META[s].label}: ${breakdown[s]}`} /> : null,
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {order.map((s) => {
          const M = HEALTH_META[s];
          return (
            <li key={s}>
              <button
                type="button"
                onClick={() => onSelect?.(s)}
                className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-surface-3"
                aria-label={`${M.label}: ${breakdown[s]} workflows. View list`}
              >
                <M.icon className={cn('h-4 w-4 shrink-0', HEALTH_TEXT[s])} aria-hidden />
                <span className="flex-1 text-sm text-fg-muted">{M.label}</span>
                <span className="text-sm font-semibold tabular text-fg">{breakdown[s]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Sparkline({ values, tone = 'accent', height = 32 }: { values: number[]; tone?: 'accent' | 'danger' | 'success'; height?: number }) {
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div style={{ height }} aria-hidden className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${tone}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={token(tone)} stopOpacity={0.25} />
              <stop offset="100%" stopColor={token(tone)} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={token(tone)} strokeWidth={1.5} fill={`url(#spark-${tone})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
