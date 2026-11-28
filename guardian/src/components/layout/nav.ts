import { Activity, Gauge, History, Lightbulb, Settings, ShieldAlert, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Key used to show a live count badge. */
  badge?: 'approvals';
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Monitor',
    items: [
      { to: '/app', label: 'Dashboard', icon: Gauge, end: true },
      { to: '/app/workflows', label: 'Workflows', icon: Activity },
      { to: '/app/executions', label: 'Executions', icon: History },
    ],
  },
  {
    title: 'Respond',
    items: [
      { to: '/app/failures', label: 'Failure Center', icon: ShieldAlert, badge: 'approvals' },
      { to: '/app/insights', label: 'AI Insights', icon: Lightbulb },
    ],
  },
  {
    title: 'Workspace',
    items: [{ to: '/app/settings', label: 'Settings', icon: Settings }],
  },
];
