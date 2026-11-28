import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, Building2, Laptop, Lock, Monitor, Moon, Palette, Plug, Sun, Trash2, User as UserIcon } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Toggle } from '@/components/ui/Form';
import { PageHeader, PlatformMark } from '@/components/ui/Misc';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Overlay';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useToast } from '@/context/ToastContext';
import { PLATFORM_LIST } from '@/data/platforms';
import { cn, initials } from '@/lib/utils';
import { hasErrors, passwordStrength, validateEmail, validatePassword, validateRequired, type Errors } from '@/lib/validation';
import type { Environment, Preferences, ThemePreference } from '@/types';

type Tab = 'profile' | 'workspace' | 'notifications' | 'appearance' | 'security';

const TABS: { value: Tab; label: string; icon: typeof UserIcon }[] = [
  { value: 'profile', label: 'Profile', icon: UserIcon },
  { value: 'workspace', label: 'Workspace', icon: Building2 },
  { value: 'notifications', label: 'Notifications', icon: Bell },
  { value: 'appearance', label: 'Appearance', icon: Palette },
  { value: 'security', label: 'Security', icon: Lock },
];

const TIMEZONES = ['UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Kolkata', 'Asia/Singapore', 'Australia/Sydney'];

function SaveBar({ dirty, onReset, saving }: { dirty: boolean; onReset: () => void; saving?: boolean }) {
  return (
    <div className="flex flex-col-reverse items-stretch gap-2 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-fg-subtle">Saved to this browser only (demo — no backend).</p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onReset} disabled={!dirty || saving}>
          Discard
        </Button>
        <Button type="submit" disabled={!dirty} loading={saving}>
          Save changes
        </Button>
      </div>
    </div>
  );
}

function ProfileSettings() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const initial = { name: user?.name ?? '', email: user?.email ?? '', title: user?.title ?? '', timezone: user?.timezone ?? 'UTC' };
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Errors<typeof initial>>({});
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = { name: validateRequired(v.name, 'Name', 2), email: validateEmail(v.email), title: v.title.length > 60 ? 'Keep the title under 60 characters.' : undefined };
    setErrors(errs);
    if (hasErrors(errs)) return;
    try {
      await updateUser({ name: v.name.trim(), email: v.email.trim(), title: v.title.trim() || undefined, timezone: v.timezone });
      toast({ title: 'Profile updated' });
    } catch (err) {
      toast({ title: 'Could not update profile', description: err instanceof Error ? err.message : undefined, tone: 'warning' });
    }
  };

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader title="Profile" description="How you appear to teammates in approvals and audit logs." />
        <CardBody className="space-y-5">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-lg font-semibold text-accent">{initials(v.name || 'U')}</span>
            <div>
              <p className="text-sm font-medium text-fg">{v.name || 'Your name'}</p>
              <p className="text-xs text-fg-subtle">Role: {user?.role} · avatar generated from initials</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.name}>
              {(id, d, inv) => <Input id={id} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-describedby={d} invalid={inv} autoComplete="name" />}
            </Field>
            <Field label="Email" error={errors.email}>
              {(id, d, inv) => <Input id={id} type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-describedby={d} invalid={inv} autoComplete="email" />}
            </Field>
            <Field label="Job title" error={errors.title} hint="Optional">
              {(id, d, inv) => <Input id={id} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} aria-describedby={d} invalid={inv} />}
            </Field>
            <Field label="Time zone">
              {(id) => <Select id={id} value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })} options={TIMEZONES.map((t) => ({ value: t, label: t }))} />}
            </Field>
          </div>
        </CardBody>
        <SaveBar dirty={dirty} onReset={() => { setV(initial); setErrors({}); }} />
      </form>
    </Card>
  );
}

function WorkspaceSettings() {
  const { prefs, update } = usePreferences();
  const { toast } = useToast();
  const [v, setV] = useState(prefs.workspace);
  const [errors, setErrors] = useState<Errors<Preferences['workspace']>>({});
  useEffect(() => setV(prefs.workspace), [prefs.workspace]);
  const dirty = JSON.stringify(v) !== JSON.stringify(prefs.workspace);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = {
      name: validateRequired(v.name, 'Workspace name', 2),
      slug: !/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(v.slug) ? 'Use 3–32 lowercase letters, numbers or hyphens.' : undefined,
    };
    setErrors(errs);
    if (hasErrors(errs)) return;
    update('workspace', { ...v, name: v.name.trim() });
    toast({ title: 'Workspace settings saved' });
  };

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={submit} noValidate>
          <CardHeader title="Workspace" description="Settings shared by everyone in this workspace. In Phase 1 these are saved in this browser only and do not change app behaviour." />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Workspace name" error={errors.name}>
              {(id, d, inv) => <Input id={id} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-describedby={d} invalid={inv} />}
            </Field>
            <Field label="Workspace URL" error={errors.slug} hint={`guardian.app/${v.slug || '…'}`}>
              {(id, d, inv) => <Input id={id} value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} aria-describedby={d} invalid={inv} />}
            </Field>
            <Field label="Default environment">
              {(id) => <Select id={id} value={v.defaultEnvironment} onChange={(e) => setV({ ...v, defaultEnvironment: e.target.value as Environment })} options={[{ value: 'production', label: 'Production' }, { value: 'staging', label: 'Staging' }, { value: 'development', label: 'Development' }]} />}
            </Field>
            <Field label="Execution history retention">
              {(id) => <Select id={id} value={String(v.retentionDays)} onChange={(e) => setV({ ...v, retentionDays: Number(e.target.value) })} options={[7, 30, 90, 365].map((d) => ({ value: String(d), label: `${d} days` }))} />}
            </Field>
            <Field label="Data region" hint="Region selection takes effect when hosting is available (Phase 2).">
              {(id, d) => <Select id={id} aria-describedby={d} value={v.region} onChange={(e) => setV({ ...v, region: e.target.value })} options={[{ value: 'eu-west', label: 'EU (West)' }, { value: 'us-east', label: 'US (East)' }, { value: 'ap-south', label: 'Asia Pacific (South)' }]} />}
            </Field>
          </CardBody>
          <SaveBar dirty={dirty} onReset={() => { setV(prefs.workspace); setErrors({}); }} />
        </form>
      </Card>

      <Card>
        <CardHeader title="Platform connections" description="Connectors are not available in Phase 1. Sample workflows are shown instead." action={<Plug className="h-4 w-4 text-fg-subtle" aria-hidden />} />
        <ul className="divide-y divide-line">
          {PLATFORM_LIST.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-5 py-3">
              <PlatformMark id={p.id} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-fg">{p.name}</p>
                <p className="text-xs capitalize text-fg-subtle">{p.kind.replace('-', ' ')}</p>
              </div>
              <Badge>Planned · Phase 2</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function NotificationSettings() {
  const { prefs, update } = usePreferences();
  const { toast } = useToast();
  const n = prefs.notifications;
  const [webhook, setWebhook] = useState(n.slackWebhook);
  const [error, setError] = useState<string>();
  const set = (patch: Partial<typeof n>) => update('notifications', { ...n, ...patch });

  const saveWebhook = (e: FormEvent) => {
    e.preventDefault();
    if (webhook && !/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+$/.test(webhook.trim())) {
      setError('Enter a valid Slack incoming-webhook URL (https://hooks.slack.com/services/…).');
      return;
    }
    setError(undefined);
    set({ slackWebhook: webhook.trim() });
    toast({ title: webhook ? 'Slack webhook saved' : 'Slack webhook removed', description: 'Stored locally. No message will be sent in Phase 1.', tone: 'info' });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Email" description="Changes save automatically. Emails are not sent in Phase 1." />
        <CardBody className="divide-y divide-line py-1">
          <Toggle label="Critical failures" description="Immediately when a critical-severity issue is detected." checked={n.emailCritical} onChange={(v) => set({ emailCritical: v })} />
          <Toggle label="Approval requests" description="When a recovery action needs your decision." checked={n.approvalRequests} onChange={(v) => set({ approvalRequests: v })} />
          <Toggle label="Daily digest" description="A summary of failures and open issues every morning." checked={n.emailDigest} onChange={(v) => set({ emailDigest: v })} />
          <Toggle label="Weekly reliability report" description="Trends, SLOs and top insights every Monday." checked={n.weeklyReport} onChange={(v) => set({ weeklyReport: v })} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="In-app" />
        <CardBody className="py-1">
          <Toggle label="Show all activity" description="Include low-severity events in the notification menu." checked={n.inAppAll} onChange={(v) => set({ inAppAll: v })} />
        </CardBody>
      </Card>
      <Card>
        <form onSubmit={saveWebhook} noValidate>
          <CardHeader title="Slack" description="Post alerts to a Slack channel via an incoming webhook." />
          <CardBody>
            <Field label="Incoming webhook URL" error={error} hint="Stored in this browser only and never called during the demo.">
              {(id, d, inv) => <Input id={id} value={webhook} onChange={(e) => setWebhook(e.target.value)} aria-describedby={d} invalid={inv} placeholder="https://hooks.slack.com/services/…" />}
            </Field>
          </CardBody>
          <div className="flex justify-end border-t border-line px-5 py-4">
            <Button type="submit" variant="secondary" disabled={webhook === n.slackWebhook}>
              Save webhook
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function OptionCard({ selected, onClick, icon, label, children }: { selected: boolean; onClick: () => void; icon: ReactNode; label: string; children?: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onClick} className={cn('flex flex-col items-start gap-3 rounded-lg border p-4 text-left transition-colors', selected ? 'border-accent ring-1 ring-accent/40' : 'border-line hover:border-line-strong')}>
      {children}
      <span className="flex items-center gap-2 text-sm font-medium text-fg">
        {icon}
        {label}
      </span>
    </button>
  );
}

function AppearanceSettings() {
  const { prefs, update } = usePreferences();
  const themes: { value: ThemePreference; label: string; icon: ReactNode; preview: string }[] = [
    { value: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" />, preview: 'bg-[#0e1421]' },
    { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" />, preview: 'bg-[#f6f8fb]' },
    { value: 'system', label: 'System', icon: <Monitor className="h-4 w-4" />, preview: 'bg-gradient-to-r from-[#0e1421] from-50% to-[#f6f8fb] to-50%' },
  ];
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Theme" description="Dark is the default. Changes apply instantly." />
        <CardBody>
          <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
            {themes.map((t) => (
              <OptionCard key={t.value} selected={prefs.theme === t.value} onClick={() => update('theme', t.value)} icon={t.icon} label={t.label}>
                <span className={cn('h-16 w-full rounded-md border border-line', t.preview)} aria-hidden />
              </OptionCard>
            ))}
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Display" />
        <CardBody className="space-y-4">
          <div role="radiogroup" aria-label="Density" className="grid gap-3 sm:grid-cols-2">
            <OptionCard selected={prefs.density === 'comfortable'} onClick={() => update('density', 'comfortable')} icon={<Laptop className="h-4 w-4" />} label="Comfortable" />
            <OptionCard selected={prefs.density === 'compact'} onClick={() => update('density', 'compact')} icon={<Laptop className="h-4 w-4" />} label="Compact" />
          </div>
          <div className="border-t border-line">
            <Toggle label="Reduce motion" description="Minimise animations and transitions." checked={prefs.reduceMotion} onChange={(v) => update('reduceMotion', v)} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function SecuritySettings() {
  const { prefs, update } = usePreferences();
  const { logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const s = prefs.security;
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState<Errors<typeof pw>>({});
  const [saving, setSaving] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    const errs = {
      current: pw.current ? undefined : 'Enter your current password.',
      next: validatePassword(pw.next, true) ?? (pw.next === pw.current ? 'New password must differ from the current one.' : undefined),
      confirm: pw.confirm !== pw.next ? 'Passwords do not match.' : undefined,
    };
    setErrors(errs);
    if (hasErrors(errs)) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 600));
    setSaving(false);
    setPw({ current: '', next: '', confirm: '' });
    toast({ title: 'Password change simulated', description: 'No password is stored in the demo.', tone: 'info' });
  };

  const strength = passwordStrength(pw.next);

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={changePassword} noValidate>
          <CardHeader title="Password" description="Simulated — authentication moves to an identity provider in Phase 2." />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <Field label="Current password" error={errors.current}>
              {(id, d, inv) => <Input id={id} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} aria-describedby={d} invalid={inv} />}
            </Field>
            <Field label="New password" error={errors.next} hint={pw.next ? `Strength: ${strength.label}` : 'At least 8 characters with a letter and a number.'}>
              {(id, d, inv) => <Input id={id} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} aria-describedby={d} invalid={inv} />}
            </Field>
            <Field label="Confirm new password" error={errors.confirm}>
              {(id, d, inv) => <Input id={id} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} aria-describedby={d} invalid={inv} />}
            </Field>
          </CardBody>
          <div className="flex justify-end border-t border-line px-5 py-4">
            <Button type="submit" loading={saving} disabled={!pw.current && !pw.next}>
              Update password
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Access & approvals" description="Simulated in Phase 1: two-factor authentication and session timeout are stored but not enforced." />
        <CardBody className="divide-y divide-line py-1">
          <Toggle
            label="Two-factor authentication"
            description={s.mfaEnabled ? 'Enabled (simulated). A real authenticator setup arrives with the identity provider.' : 'Require a second factor at sign-in (simulated in Phase 1).'}
            checked={s.mfaEnabled}
            onChange={(v) => {
              update('security', { ...s, mfaEnabled: v });
              toast({ title: v ? '2FA enabled (simulated)' : '2FA disabled (simulated)', tone: 'info' });
            }}
          />
          <Toggle label="Require approval for every recovery action" description="Locked on in Phase 1: GUARDIAN never runs actions without a human decision." checked disabled onChange={() => undefined} />
          <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <label htmlFor="session-timeout" className="text-sm font-medium text-fg">
                Session timeout
              </label>
              <p className="text-xs text-fg-subtle">Sign out automatically after inactivity.</p>
            </div>
            <Select id="session-timeout" value={String(s.sessionTimeoutMins)} onChange={(e) => update('security', { ...s, sessionTimeoutMins: Number(e.target.value) })} options={[15, 30, 60, 240, 720].map((m) => ({ value: String(m), label: m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}` }))} className="sm:w-40" />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Sessions" />
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Laptop className="h-5 w-5 text-fg-subtle" aria-hidden />
            <div>
              <p className="text-sm text-fg">This browser</p>
              <p className="text-xs text-fg-subtle">Current session · stored locally</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => { logout(); navigate('/login'); }}>
            Sign out
          </Button>
        </CardBody>
      </Card>

      <Card className="border-danger/30">
        <CardHeader title="Danger zone" />
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-fg">Clear local demo data</p>
            <p className="text-xs text-fg-subtle">Removes your session, preferences and demo decisions from this browser.</p>
          </div>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setClearOpen(true)}>
            Clear data
          </Button>
        </CardBody>
      </Card>

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        size="sm"
        title="Clear all local demo data?"
        description="You will be signed out and all settings will return to defaults."
        footer={
          <>
            <Button variant="secondary" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                try {
                  Object.keys(localStorage)
                    .filter((k) => k.startsWith('guardian.'))
                    .forEach((k) => localStorage.removeItem(k));
                } catch {
                  /* storage unavailable */
                }
                window.location.replace(window.location.pathname + '#/');
                window.location.reload();
              }}
            >
              Clear and sign out
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">This only affects this browser. There is no server-side data in Phase 1.</p>
      </Modal>
    </div>
  );
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.value === params.get('tab'))?.value ?? 'profile') as Tab;

  return (
    <div>
      <PageHeader title="Settings" description="Manage your profile, workspace, notifications, appearance and security." />
      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex gap-1 lg:flex-col">
            {TABS.map((t) => (
              <li key={t.value}>
                <button
                  onClick={() => setParams({ tab: t.value }, { replace: true })}
                  aria-current={tab === t.value ? 'page' : undefined}
                  className={cn('flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors', tab === t.value ? 'bg-surface-3 text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg')}
                >
                  <t.icon className="h-4 w-4" aria-hidden />
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          {tab === 'profile' && <ProfileSettings />}
          {tab === 'workspace' && <WorkspaceSettings />}
          {tab === 'notifications' && <NotificationSettings />}
          {tab === 'appearance' && <AppearanceSettings />}
          {tab === 'security' && <SecuritySettings />}
        </div>
      </div>
    </div>
  );
}
