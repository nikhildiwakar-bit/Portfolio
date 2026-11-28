import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Execution } from '@/types';
import { ExecutionStatusBadge } from '@/components/ui/Badge';
import { PlatformMark } from '@/components/ui/Misc';
import { formatDateTime, formatDuration, timeAgo, titleCase } from '@/lib/utils';

/** Responsive execution table: full table ≥ md, stacked rows on mobile. */
export function ExecutionList({ executions, showWorkflow = true }: { executions: Execution[]; showWorkflow?: boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-fg-subtle">
              <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Execution</th>
              {showWorkflow && <th scope="col" className="px-3 py-2.5 font-medium">Workflow</th>}
              <th scope="col" className="px-3 py-2.5 font-medium">Started</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Duration</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Error summary</th>
              <th scope="col" className="w-10 px-3 py-2.5"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {executions.map((e) => (
              <tr key={e.id} className="group relative transition-colors hover:bg-surface-2">
                <td className="px-5 py-3"><ExecutionStatusBadge status={e.status} /></td>
                <td className="px-3 py-3">
                  <Link to={`/app/executions/${e.id}`} className="font-mono text-xs text-fg after:absolute after:inset-0 hover:text-accent">
                    {e.id}
                  </Link>
                  <p className="text-2xs text-fg-subtle">{titleCase(e.trigger)}</p>
                </td>
                {showWorkflow && (
                  <td className="max-w-[220px] px-3 py-3">
                    <span className="flex items-center gap-2">
                      <PlatformMark id={e.platform} size="sm" />
                      <span className="truncate text-fg-muted">{e.workflowName}</span>
                    </span>
                  </td>
                )}
                <td className="whitespace-nowrap px-3 py-3 text-fg-muted" title={formatDateTime(e.startedAt)}>{timeAgo(e.startedAt)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right tabular text-fg-muted">{formatDuration(e.durationMs)}</td>
                <td className="max-w-[320px] px-3 py-3">
                  {e.errorSummary ? <span className="line-clamp-1 text-xs text-danger/90">{e.errorSummary}</span> : <span className="text-xs text-fg-subtle">—</span>}
                </td>
                <td className="px-3 py-3 text-fg-subtle"><ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {executions.map((e) => (
          <li key={e.id}>
            <Link to={`/app/executions/${e.id}`} className="block px-4 py-3.5 hover:bg-surface-2">
              <div className="flex items-center justify-between gap-3">
                <ExecutionStatusBadge status={e.status} />
                <span className="text-xs text-fg-subtle">{timeAgo(e.startedAt)} · {formatDuration(e.durationMs)}</span>
              </div>
              {showWorkflow && <p className="mt-2 truncate text-sm font-medium text-fg">{e.workflowName}</p>}
              <p className="mt-0.5 font-mono text-2xs text-fg-subtle">{e.id}</p>
              {e.errorSummary && <p className="mt-1.5 line-clamp-2 text-xs text-danger/90">{e.errorSummary}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
