import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, FlaskConical, LogOut, Menu, Moon, Search, Settings, Sun, User, X } from 'lucide-react';
import { Sidebar, SidebarContent } from './Sidebar';
import { CommandPalette } from './CommandPalette';
import { Dropdown } from '@/components/ui/Dropdown';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useQuery } from '@/hooks/useQuery';
import { getActivity } from '@/services/api';
import { cn, initials, timeAgo } from '@/lib/utils';
import { useLocalStorage } from '@/hooks/useLocalStorage';

function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={onClose} aria-hidden />
      <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-in-left border-r border-line bg-surface">
        <button onClick={onClose} className="absolute right-3 top-3.5 z-10 rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg" aria-label="Close navigation">
          <X className="h-4 w-4" />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}

function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const { user, logout } = useAuth();
  const { resolvedTheme, update } = usePreferences();
  const navigate = useNavigate();
  const [readAt, setReadAt] = useLocalStorage<number>('guardian.notificationsReadAt', 0);
  const { data: activityData } = useQuery(() => getActivity(), []);
  const ACTIVITY = activityData ?? [];
  const unread = ACTIVITY.filter((a) => new Date(a.at).getTime() > readAt).length;

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-canvas/70 sm:px-6">
      <button onClick={onMenu} className="-ml-1 rounded-md p-2 text-fg-muted hover:bg-surface-3 hover:text-fg lg:hidden" aria-label="Open navigation">
        <Menu className="h-5 w-5" />
      </button>

      <button
        onClick={onSearch}
        className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-sm text-fg-subtle transition-colors hover:border-line-strong sm:max-w-sm"
        aria-label="Search (Ctrl+K)"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className="truncate">Search workflows, issues…</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 font-mono text-2xs sm:inline">⌘K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <span className="mr-2 hidden items-center gap-1.5 rounded-md border border-dashed border-warning/40 px-2 py-1 text-2xs font-medium uppercase tracking-wide text-warning md:inline-flex">
          <FlaskConical className="h-3 w-3" aria-hidden /> Demo mode
        </span>

        <button
          onClick={() => update('theme', resolvedTheme === 'dark' ? 'light' : 'dark')}
          className="rounded-md p-2 text-fg-muted hover:bg-surface-3 hover:text-fg"
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {resolvedTheme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        <Dropdown
          label="Notifications"
          header={
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-fg">Notifications</span>
              <span className="text-2xs text-fg-subtle">Demo events</span>
            </div>
          }
          items={[
            ...ACTIVITY.slice(0, 5).map((a) => ({
              key: a.id,
              label: <span className={cn('text-sm', new Date(a.at).getTime() > readAt ? 'text-fg' : 'text-fg-muted')}>{a.title}</span>,
              description: `${a.detail} · ${timeAgo(a.at)}`,
              onSelect: () => a.href && navigate(a.href),
            })),
            { key: 'mark', label: <span className="text-xs text-accent">Mark all as read</span>, onSelect: () => setReadAt(Date.now()) },
          ]}
          className="[&_[role=menu]]:w-[340px] [&_[role=menu]]:max-w-[calc(100vw-2rem)]"
          trigger={({ toggle, open, id }) => (
            <button onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-controls={`${id}-menu`} className="relative rounded-md p-2 text-fg-muted hover:bg-surface-3 hover:text-fg" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
              <Bell className="h-[18px] w-[18px]" />
              {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-danger ring-2 ring-canvas" aria-hidden />}
            </button>
          )}
        />

        <Dropdown
          label="Account"
          header={
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{user?.name}</p>
              <p className="truncate text-xs text-fg-subtle">{user?.email}</p>
            </div>
          }
          items={[
            { key: 'profile', label: 'Profile', icon: <User className="h-4 w-4" />, onSelect: () => navigate('/app/settings?tab=profile') },
            { key: 'settings', label: 'Workspace settings', icon: <Settings className="h-4 w-4" />, onSelect: () => navigate('/app/settings?tab=workspace') },
            {
              key: 'logout',
              label: 'Sign out',
              icon: <LogOut className="h-4 w-4" />,
              danger: true,
              onSelect: () => {
                logout();
                navigate('/login');
              },
            },
          ]}
          trigger={({ toggle, open, id }) => (
            <button onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-controls={`${id}-menu`} className="ml-1 flex items-center gap-2 rounded-lg p-1 hover:bg-surface-3" aria-label="Account menu">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/20 text-xs font-semibold text-accent">{initials(user?.name ?? 'U')}</span>
            </button>
          )}
        />
      </div>
    </header>
  );
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-white">
        Skip to content
      </a>
      <Sidebar />
      <MobileNav open={mobileOpen} onClose={closeMobile} />
      <CommandPalette open={searchOpen} onClose={closeSearch} />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setMobileOpen(true)} onSearch={() => setSearchOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
