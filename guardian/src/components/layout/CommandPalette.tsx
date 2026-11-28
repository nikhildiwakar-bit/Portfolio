import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Activity, CornerDownLeft, History, Search, ShieldAlert } from 'lucide-react';
import { listExecutions, listWorkflows } from '@/services/api';
import { useQuery } from '@/hooks/useQuery';
import { useDebounce } from '@/hooks/useDebounce';
import type { Execution } from '@/types';
import { useIssues } from '@/context/IssuesContext';
import { NAV_SECTIONS } from './nav';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface Result {
  id: string;
  group: string;
  label: string;
  sub?: string;
  to: string;
  icon: LucideIcon;
}

/** Global search across pages, workflows, executions and issues (⌘K / Ctrl+K). */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { issues } = useIssues();
  const { data: workflows } = useQuery(() => listWorkflows(), []);
  const debounced = useDebounce(q, 200).trim();
  const { data: execHits } = useQuery(() => (debounced ? listExecutions({ search: debounced }) : Promise.resolve([] as Execution[])), [debounced]);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    const pages: Result[] = NAV_SECTIONS.flatMap((s) => s.items).map((i) => ({ id: i.to, group: 'Pages', label: i.label, to: i.to, icon: i.icon }));
    const match = (...v: string[]) => !term || v.some((x) => x.toLowerCase().includes(term));
    const wf: Result[] = (workflows ?? []).filter((w) => match(w.name, w.team, w.owner, ...w.tags)).map((w) => ({ id: w.id, group: 'Workflows', label: w.name, sub: `${w.team} · ${w.status}`, to: `/app/workflows/${w.id}`, icon: Activity }));
    const is: Result[] = issues.filter((i) => match(i.title, i.workflowName, i.id)).map((i) => ({ id: i.id, group: 'Issues', label: i.title, sub: `${i.id.toUpperCase().replace('_', '-')} · ${i.severity}`, to: `/app/failures?issue=${i.id}`, icon: ShieldAlert }));
    const ex: Result[] = term
      ? (execHits ?? []).slice(0, 5).map((e) => ({ id: e.id, group: 'Executions', label: e.id, sub: `${e.workflowName} · ${e.status}`, to: `/app/executions/${e.id}`, icon: History }))
      : [];
    return [...pages.filter((p) => match(p.label)), ...wf.slice(0, term ? 6 : 4), ...is.slice(0, term ? 5 : 3), ...ex];
  }, [q, issues, workflows, execHits]);

  useEffect(() => setActive(0), [q]);

  if (!open) return null;

  const go = (r: Result) => {
    navigate(r.to);
    onClose();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      go(results[active]!);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastGroup = '';
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Search" className="relative w-full max-w-xl animate-slide-up overflow-hidden rounded-xl border border-line bg-surface shadow-pop" onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-fg-subtle" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search workflows, issues, executions, pages…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-results"
            aria-activedescendant={results[active] ? `cmdk-${results[active]!.group}-${results[active]!.id}` : undefined}
            className="h-12 flex-1 bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-2xs text-fg-subtle">Esc</kbd>
        </div>
        <ul id="cmdk-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-fg-subtle">No results for “{q}”.</li>}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <li key={`${r.group}-${r.id}`} role="presentation">
                {header && <p className="label-eyebrow px-3 pb-1 pt-3 first:pt-1">{header}</p>}
                <button
                  id={`cmdk-${r.group}-${r.id}`}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left', i === active ? 'bg-surface-3' : '')}
                >
                  <r.icon className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{r.label}</span>
                    {r.sub && <span className="block truncate text-xs text-fg-subtle">{r.sub}</span>}
                  </span>
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-fg-subtle" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
