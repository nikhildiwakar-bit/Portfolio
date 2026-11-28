import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Info } from 'lucide-react';
import { Logo } from '@/components/ui/Misc';

export function SimulatedAuthNotice() {
  return (
    <div className="flex gap-2.5 rounded-lg border border-dashed border-warning/40 bg-warning/5 p-3 text-xs leading-relaxed text-fg-muted" role="note">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p>
        <span className="font-medium text-warning">Simulated authentication.</span> This Phase 1 demo has no backend: credentials are checked only for format, never sent anywhere, and the session is stored in this browser.
      </p>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <Link to="/" className="w-fit" aria-label="GUARDIAN home">
          <Logo />
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-fg-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-center text-sm text-fg-muted">{footer}</div>}
          </div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-line bg-surface lg:block" aria-hidden>
        <div className="grid-bg absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div className="relative flex h-full flex-col justify-center px-14">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Automation reliability</p>
          <p className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-tight text-fg">Any AI agent. Any automation platform. One reliability layer.</p>
          <ul className="mt-10 space-y-4">
            {['Unified health across workflows and AI agents', 'Evidence-backed root-cause analysis', 'Recovery actions that wait for human approval'].map((t) => (
              <li key={t} className="flex items-center gap-3 text-sm text-fg-muted">
                <CheckCircle2 className="h-4 w-4 text-accent" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
