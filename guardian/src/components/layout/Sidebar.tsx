import { NavLink } from 'react-router-dom';
import { BookOpen, FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/ui/Misc';
import { useIssues } from '@/context/IssuesContext';
import { usePreferences } from '@/context/PreferencesContext';
import { NAV_SECTIONS } from './nav';

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { issues } = useIssues();
  const { prefs } = usePreferences();
  const pending = issues.filter((i) => i.status === 'awaiting-approval').length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
        <NavLink to="/app" onClick={onNavigate} aria-label="GUARDIAN dashboard">
          <Logo />
        </NavLink>
      </div>

      <div className="px-3 pt-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent/15 text-xs font-semibold text-accent">{prefs.workspace.name.slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-fg">{prefs.workspace.name}</p>
            <p className="truncate text-2xs text-fg-subtle">Demo workspace · {prefs.workspace.region}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="label-eyebrow mb-2 px-3">{section.title}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive ? 'bg-accent/10 text-fg' : 'text-fg-muted hover:bg-surface-3 hover:text-fg',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" aria-hidden />}
                        <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-accent' : 'text-fg-subtle group-hover:text-fg-muted')} aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        {item.badge === 'approvals' && pending > 0 && (
                          <span className="rounded-md bg-warning/15 px-1.5 py-0.5 text-2xs font-semibold tabular text-warning" aria-label={`${pending} pending approvals`}>
                            {pending}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-line p-3">
        <div className="rounded-lg border border-dashed border-warning/30 bg-warning/5 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-warning">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Phase 1 demo
          </p>
          <p className="mt-1 text-2xs leading-relaxed text-fg-muted">All data is sample data. No real workflows are connected and no recovery actions are executed.</p>
        </div>
        <NavLink to="/" onClick={onNavigate} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-fg-subtle hover:bg-surface-3 hover:text-fg">
          <BookOpen className="h-3.5 w-3.5" aria-hidden /> Product overview
        </NavLink>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
      <SidebarContent />
    </aside>
  );
}
