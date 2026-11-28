import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Check,
  ClipboardCheck,
  Eye,
  FileLock2,
  GitBranch,
  KeyRound,
  Layers,
  LineChart,
  Lock,
  Menu,
  Plug,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Workflow as WorkflowIcon,
  X,
  Bot,
  Landmark,
  Truck,
  Headphones,
} from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Misc';
import { PLATFORM_LIST } from '@/data/platforms';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '#product', label: 'Product' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#use-cases', label: 'Use cases' },
  { href: '#security', label: 'Security' },
  { href: '#pricing', label: 'Pricing' },
];

/** In-page anchor scrolling that coexists with hash-based routing. */
function scrollToId(e: React.MouseEvent, href: string) {
  e.preventDefault();
  document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function LandingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 transition-colors', scrolled || open ? 'border-b border-line bg-canvas/90 backdrop-blur' : 'border-b border-transparent')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="GUARDIAN home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={(e) => scrollToId(e, n.href)} className="text-sm text-fg-muted transition-colors hover:text-fg">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <ButtonLink to="/login" variant="ghost">
            Sign in
          </ButtonLink>
          <ButtonLink to="/signup">Try the demo</ButtonLink>
        </div>
        <button className="rounded-md p-2 text-fg-muted hover:bg-surface-3 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="animate-fade-in border-t border-line px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Mobile">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                onClick={(e) => {
                  scrollToId(e, n.href);
                  setOpen(false);
                }}
                className="rounded-md px-2 py-2.5 text-sm text-fg-muted hover:bg-surface-3 hover:text-fg"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-2">
            <ButtonLink to="/login" variant="secondary">
              Sign in
            </ButtonLink>
            <ButtonLink to="/signup">Try the demo</ButtonLink>
          </div>
        </div>
      )}
    </header>
  );
}

/** Illustrative product preview built in HTML (not a screenshot, not live data). */
function HeroPreview() {
  const rows = [
    { name: 'Invoice sync to ledger', p: 'N8', status: 'Failing', tone: 'text-danger', dot: 'bg-danger', score: 41 },
    { name: 'Support ticket triage agent', p: 'LG', status: 'Degraded', tone: 'text-warning', dot: 'bg-warning', score: 72 },
    { name: 'Inbound lead enrichment', p: 'ZP', status: 'Healthy', tone: 'text-success', dot: 'bg-success', score: 97 },
    { name: 'Nightly warehouse ETL', p: 'AF', status: 'Healthy', tone: 'text-success', dot: 'bg-success', score: 93 },
  ];
  const bars = [6, 5, 7, 5, 6, 4, 5, 13, 12, 6, 5, 7, 6, 5, 4, 6, 5, 7, 6, 9, 11, 14];
  return (
    <div className="relative mx-auto mt-14 max-w-5xl text-left">
      <div className="absolute -inset-x-10 -top-10 h-64 rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <div className="relative overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          </div>
          <span className="text-2xs uppercase tracking-wider text-fg-subtle">Illustrative preview · sample data</span>
        </div>
        <div className="grid gap-4 p-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border border-line bg-surface-2">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="text-xs font-medium text-fg">Workflows</span>
              <span className="text-2xs text-fg-subtle">4 of 14</span>
            </div>
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.name} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-surface-3 font-mono text-[9px] font-semibold text-fg-muted">{r.p}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-fg">{r.name}</span>
                  <span className={cn('hidden items-center gap-1.5 text-2xs sm:inline-flex', r.tone)}>
                    <span className={cn('h-1.5 w-1.5 rounded-full', r.dot)} />
                    {r.status}
                  </span>
                  <span className="w-6 text-right text-2xs tabular text-fg-subtle">{r.score}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-surface-2 p-4">
              <p className="text-2xs text-fg-subtle">Failed executions · 22 days</p>
              <div className="mt-3 flex h-16 items-end gap-[3px]" aria-hidden>
                {bars.map((b, i) => (
                  <span key={i} className={cn('flex-1 rounded-t-sm', i >= 19 || i === 7 || i === 8 ? 'bg-danger/80' : 'bg-line-strong')} style={{ height: `${b * 7}%` }} />
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-accent/30 bg-accent/5 p-4">
              <p className="flex items-center gap-1.5 text-2xs font-medium text-accent">
                <BrainCircuit className="h-3.5 w-3.5" aria-hidden /> Root-cause hypothesis
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">OAuth refresh token for the Ledger API connection likely expired. 14 consecutive 401s at the same step.</p>
              <div className="mt-3 flex items-center gap-2">
                <span className="rounded bg-accent px-2 py-1 text-2xs font-medium text-white">Review & approve</span>
                <span className="text-2xs text-fg-subtle">Human approval required</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Eye, title: 'Cross-platform monitoring', body: 'One view of workflow health across workflow tools, orchestrators, CI pipelines and AI agents — instead of a tab per vendor.' },
  { icon: Stethoscope, title: 'Failure detection & grouping', body: 'Related failures are grouped into a single issue with severity, category and blast radius, so teams fix causes, not symptoms.' },
  { icon: BrainCircuit, title: 'Root-cause analysis', body: 'Each issue gets an evidence-backed hypothesis with a confidence score. Evidence is shown, so engineers can verify rather than trust.' },
  { icon: UserCheck, title: 'Human-approved recovery', body: 'Suggested recovery actions are ranked by risk. Anything that changes a system requires explicit approval and is fully audited.' },
  { icon: LineChart, title: 'Reliability analytics', body: 'Success rates, latency percentiles and failure trends per workflow, team and platform — the reliability SLOs automation never had.' },
  { icon: Bot, title: 'Built for AI agents', body: 'LLM-specific failure modes — schema violations, context overflows, tool outages — are first-class categories, not generic errors.' },
];

const STEPS = [
  { icon: Plug, title: 'Connect', body: 'Attach platforms through read-only connectors or a lightweight SDK. No workflow rewrites.' },
  { icon: Activity, title: 'Observe', body: 'Every execution, step and log line is normalised into one reliability model.' },
  { icon: Stethoscope, title: 'Diagnose', body: 'Failures are grouped, categorised and analysed with evidence and confidence.' },
  { icon: ClipboardCheck, title: 'Recover safely', body: 'Recovery actions are proposed, approved by a human and executed with a full audit trail.' },
];

const USE_CASES = [
  { icon: Landmark, title: 'Finance operations', body: 'Catch failed ledger postings and reconciliation breaks before month-end close, not after.' },
  { icon: Headphones, title: 'AI support agents', body: 'Track malformed model output, retrieval timeouts and prompt regressions in production agents.' },
  { icon: Truck, title: 'Logistics & fulfilment', body: 'Know when inventory and shipment syncs fall behind before customers notice.' },
  { icon: GitBranch, title: 'Platform engineering', body: 'Unify CI/CD pipeline reliability with business automation in a single view.' },
];

const SECURITY = [
  { icon: Lock, title: 'Least-privilege by design', body: 'Monitoring connectors are read-only. Write access is separate, scoped and opt-in per action.' },
  { icon: UserCheck, title: 'Human-in-the-loop', body: 'No recovery runs without approval unless you explicitly create a policy that allows it.' },
  { icon: ScrollText, title: 'Complete audit trail', body: 'Every detection, decision and action is recorded with who, when and why.' },
  { icon: KeyRound, title: 'Secrets stay in your vault', body: 'Credentials are referenced, never displayed, and can be held in your own secrets manager.' },
  { icon: FileLock2, title: 'Data minimisation', body: 'Payload capture is configurable, with redaction rules and retention limits per workspace.' },
  { icon: Layers, title: 'Tenant isolation', body: 'Workspaces are isolated logically and, on Enterprise, physically by region.' },
];

const PLANS = [
  { name: 'Starter', price: '$0', cadence: 'during preview', desc: 'For individuals evaluating automation reliability.', features: ['Up to 10 workflows', '7-day execution history', 'Failure detection', 'Email alerts'], cta: 'Start with the demo', highlight: false },
  { name: 'Team', price: '$49', cadence: 'per seat / month', desc: 'For teams running automation in production.', features: ['Up to 250 workflows', '30-day execution history', 'Root-cause analysis', 'Approval workflows', 'Slack & webhook alerts'], cta: 'Try the demo', highlight: true },
  { name: 'Enterprise', price: 'Custom', cadence: 'annual agreement', desc: 'For organisations with compliance requirements.', features: ['Unlimited workflows', 'Custom retention', 'SSO / SAML & SCIM', 'Regional data residency', 'Dedicated support'], cta: 'Explore the demo', highlight: false },
];

function Section({ id, eyebrow, title, intro, children, className }: { id?: string; eyebrow: string; title: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-20 py-20 sm:py-24', className)}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{eyebrow}</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h2>
          {intro && <p className="mt-4 text-base leading-relaxed text-fg-muted">{intro}</p>}
        </div>
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas">
      <LandingNav />

      <main>
        {/* Hero */}
        <section className="relative pb-16 pt-32 sm:pt-40">
          <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" aria-hidden />
          <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-fg-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
              Phase 1 preview · interactive demo with sample data
            </span>
            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-fg sm:text-5xl sm:leading-[1.1]">The reliability layer for automated work.</h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-fg-muted sm:text-lg">
              GUARDIAN monitors workflows and AI agents across platforms, explains why they fail, and helps your team recover safely — with a human approving every change.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink to="/signup" size="lg" className="w-full sm:w-auto">
                Explore the demo <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
              <a href="#how-it-works" onClick={(e) => scrollToId(e, '#how-it-works')} className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-line-strong px-5 text-sm font-medium text-fg hover:bg-surface-3 sm:w-auto">
                How it works
              </a>
            </div>
            <p className="mt-4 text-xs text-fg-subtle">Any AI agent. Any automation platform. One reliability layer.</p>
            <HeroPreview />
          </div>
        </section>

        {/* Platforms */}
        <section className="border-y border-line bg-surface/40 py-10" aria-labelledby="platforms-title">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p id="platforms-title" className="text-center text-xs text-fg-subtle">
              Designed for the platforms teams already run — integrations planned for Phase 2
            </p>
            <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
              {PLATFORM_LIST.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm text-fg-muted">
                  <span className="flex h-6 w-6 items-center justify-center rounded font-mono text-[9px] font-semibold" style={{ color: p.color, background: `${p.color}1a` }} aria-hidden>
                    {p.mark}
                  </span>
                  {p.name}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Product intro */}
        <Section id="product" eyebrow="The problem" title="Automation runs the business. Nobody is watching it." intro="Companies run hundreds of workflows and a growing number of AI agents across disconnected tools. When one fails, it fails quietly — an invoice never posts, a ticket never gets answered — and someone finds out days later.">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { k: 'Fragmented', v: 'Every platform has its own run history, alerting and error format. There is no single source of truth.' },
              { k: 'Silent', v: 'Many failures don’t throw errors: an agent returns plausible but invalid output, or a sync quietly skips records.' },
              { k: 'Risky to fix', v: 'Re-running or patching production automation without context can duplicate payments or corrupt data.' },
            ].map((x) => (
              <div key={x.k} className="card p-6">
                <p className="text-sm font-semibold text-fg">{x.k}</p>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{x.v}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Features */}
        <Section eyebrow="Key capabilities" title="From “something broke” to a safe, approved fix." className="pt-0 sm:pt-0">
          <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-surface p-6">
                <f.icon className="h-5 w-5 text-accent" aria-hidden />
                <h3 className="mt-4 text-sm font-semibold text-fg">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* How it works */}
        <Section id="how-it-works" eyebrow="How it works" title="Four steps, with a human at the decision point." className="border-t border-line bg-surface/30">
          <ol className="grid gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-accent">
                    <s.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-fg-subtle">0{i + 1}</span>
                  {i < STEPS.length - 1 && <span className="hidden h-px flex-1 bg-line md:block" aria-hidden />}
                </div>
                <h3 className="mt-4 text-sm font-semibold text-fg">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        {/* Use cases */}
        <Section id="use-cases" eyebrow="Use cases" title="Built for teams whose automation can’t silently fail.">
          <div className="grid gap-4 sm:grid-cols-2">
            {USE_CASES.map((u) => (
              <div key={u.title} className="card flex gap-4 p-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <u.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-fg">{u.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{u.body}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Security */}
        <Section id="security" eyebrow="Security & trust" title="Safe by default. Observability first, action second." intro="GUARDIAN is designed so that seeing a problem never requires the ability to change anything. The principles below guide the platform architecture; certifications will follow general availability." className="border-t border-line bg-surface/30">
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY.map((s) => (
              <div key={s.title}>
                <s.icon className="h-5 w-5 text-accent" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold text-fg">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Pricing */}
        <Section id="pricing" eyebrow="Pricing preview" title="Simple pricing that scales with your automation." intro="Indicative pricing for planning purposes. Plans are not yet available for purchase.">
          <div className="grid gap-4 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className={cn('card flex flex-col p-6', p.highlight && 'border-accent/50 ring-1 ring-accent/30')}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-fg">{p.name}</h3>
                  {p.highlight && <span className="rounded-md bg-accent/15 px-2 py-0.5 text-2xs font-medium text-accent">Most popular</span>}
                </div>
                <p className="mt-4">
                  <span className="text-3xl font-semibold tracking-tight text-fg">{p.price}</span> <span className="text-sm text-fg-subtle">{p.cadence}</span>
                </p>
                <p className="mt-2 text-sm text-fg-muted">{p.desc}</p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-fg-muted">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                <ButtonLink to="/signup" variant={p.highlight ? 'primary' : 'secondary'} className="mt-8 w-full">
                  {p.cta}
                </ButtonLink>
              </div>
            ))}
          </div>
        </Section>

        {/* CTA */}
        <section className="px-4 pb-24 sm:px-6">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl border border-line bg-surface px-6 py-14 text-center sm:px-12">
            <div className="grid-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" aria-hidden />
            <div className="relative">
              <ShieldCheck className="mx-auto h-8 w-8 text-accent" aria-hidden />
              <h2 className="mx-auto mt-4 max-w-xl text-2xl font-semibold tracking-tight text-fg sm:text-3xl">See how GUARDIAN handles a real-world failure.</h2>
              <p className="mx-auto mt-3 max-w-lg text-sm text-fg-muted">Walk through a sample workspace: detect a failing workflow, review the root-cause evidence and approve a simulated recovery.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <ButtonLink to="/signup" size="lg">
                  Open the demo workspace
                </ButtonLink>
                <ButtonLink to="/login" size="lg" variant="outline">
                  Sign in
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-fg-subtle">The reliability layer for automated workflows and AI agents.</p>
          </div>
          <div>
            <p className="label-eyebrow">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              {NAV.slice(0, 3).map((n) => (
                <li key={n.href}>
                  <a href={n.href} onClick={(e) => scrollToId(e, n.href)} className="text-fg-muted hover:text-fg">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label-eyebrow">Company</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#security" onClick={(e) => scrollToId(e, '#security')} className="text-fg-muted hover:text-fg">
                  Security
                </a>
              </li>
              <li>
                <a href="#pricing" onClick={(e) => scrollToId(e, '#pricing')} className="text-fg-muted hover:text-fg">
                  Pricing
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="label-eyebrow">Demo</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/login" className="text-fg-muted hover:text-fg">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/signup" className="text-fg-muted hover:text-fg">
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} GUARDIAN. Phase 1 preview.</p>
            <p className="flex items-center gap-1.5">
              <WorkflowIcon className="h-3.5 w-3.5" aria-hidden /> Demo build — all product data shown is sample data.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
