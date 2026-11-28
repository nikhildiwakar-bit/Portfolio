# GUARDIAN — Phase 1 Frontend

**Any AI agent. Any automation platform. One reliability layer.**

GUARDIAN is an automation reliability and monitoring platform. Phase 1 is the complete, working frontend: the marketing site, simulated authentication and the full product UI, driven by clearly labelled demo data.

> **Phase 1 is a demo.** No real workflows are connected, no AI model analyses anything, authentication is simulated, and recovery actions are never executed. Every screen that shows sample data is marked as such.

## Run it

Requires Node.js 18+ (tested on Node 22).

```bash
cd guardian
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run typecheck  # TypeScript strict mode
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

Sign in with **Fill in demo account** on the login page, or any well-formed email with a password of 8+ characters.

The build uses relative asset paths and hash routing (`#/app/...`), so `dist/` can be served from any static host or sub-path (e.g. GitHub Pages) without server rewrites.

## Documentation

- [`docs/AUDIT_PHASE1.md`](docs/AUDIT_PHASE1.md): Phase 1 audit, bugs fixed, limitations, where demo data lives
- [`docs/PHASE2_PLAN.md`](docs/PHASE2_PLAN.md): backend architecture, database design, API, security review, step-by-step plan, risks
- [`.env.example`](.env.example): configuration (`VITE_USE_MOCK_API`, `VITE_API_BASE_URL`). Never put secrets in `VITE_*` variables.

## Tech stack

React 18 · TypeScript (strict) · Vite 5 · Tailwind CSS 3 · React Router 6 · Recharts 2 · Lucide icons · clsx

## Project structure

```
guardian/
├── index.html                 # Fonts, theme pre-paint script
├── tailwind.config.js         # Design tokens → Tailwind colours
└── src/
    ├── main.tsx / App.tsx     # Providers, routes, auth guards, lazy-loaded pages
    ├── index.css              # Design tokens (CSS variables, dark + light)
    ├── types/                 # Domain model (Workflow, Execution, Issue, Insight…)
    ├── data/                  # DEMO DATA — deterministic, seeded, clearly labelled
    ├── config/env.ts          # The only place environment variables are read
    ├── services/              # api.ts (data, demo today), auth.ts (simulated), http.ts (Phase 2 client)
    ├── context/               # Auth (simulated), Preferences, Issues/approvals, Toasts
    ├── hooks/                 # useQuery, useDebounce, useLocalStorage, useMediaQuery…
    ├── lib/                   # Formatting, validation, CSV export
    ├── components/
    │   ├── ui/                # Design system: Button, Card, Badge, Form, Tabs, Dropdown, Modal/Drawer…
    │   ├── layout/            # App shell: Sidebar, Topbar, mobile nav, ⌘K command palette
    │   ├── charts/            # Recharts wrappers using theme tokens
    │   ├── failures/          # Approval dialog (simulated dry-run)
    │   └── shared/            # StatCard, ExecutionList, ErrorBoundary, PageLoader
    └── pages/
        ├── LandingPage.tsx
        ├── auth/              # Login, Signup, Forgot password
        └── app/               # Dashboard, Workflows (+detail), Executions (+detail),
                               # Failure Center, AI Insights, Settings
```

## What works

- **Landing page** — hero, problem, capabilities, how it works, use cases, security, pricing preview, CTA, footer, mobile menu.
- **Auth** — login, signup (password strength, confirmation, terms), forgot password; inline validation; protected routes that return you to the page you asked for.
- **Dashboard** — KPIs with period-over-period deltas, 7/14/30-day range, execution volume, failure trend, failures by category, health breakdown (click through to filtered list), needs-attention list, activity feed, insight and approval previews.
- **Workflows** — search, status tabs, platform/environment filters (kept in the URL), sortable columns, CSV export, mobile card layout; detail page with metrics, duration chart, step pipeline highlighting failing steps, executions and issues tabs, copy ID, mute alerts.
- **Executions** — table or timeline view, status/platform/time-window filters, search, paging; detail page with step waterfall and filterable, copyable logs.
- **Failure Center** — severity/category/search filters, root-cause hypothesis with confidence and evidence, risk-ranked recovery actions, approve (with explicit acknowledgement) or reject (with required reason), mark resolved, reset demo decisions. Desktop master–detail; drawer on mobile.
- **AI Insights** — category tabs, sorting, dismiss/restore, detail dialog with recommendations, related workflows and feedback.
- **Settings** — profile, workspace (slug validation), notifications (Slack URL validation), appearance (dark/light/system, density, reduced motion), security (password change, 2FA toggle, session timeout, clear local data).
- **Global** — ⌘K / Ctrl+K search, notifications menu, theme toggle, toasts, skip link, keyboard-navigable tabs/menus/dialogs with focus trapping.

## Design system

- Dark-first; every colour is a CSS variable in `src/index.css`, so light mode is a token swap, not a second stylesheet.
- Status colours (success / warning / danger) are reserved for state and always paired with an icon and text label. Red and amber can't be fully separated for colour-blind readers, so trend charts are single-series (volume in accent, failures in danger) rather than red/green stacks.
- Demo content is marked with `DemoTag`. AI output is marked "Simulated AI".

## Known limitations (Phase 1)

- **No backend.** All data comes from `src/data` via `src/services/api.ts`, with a small simulated delay.
- **Simulated authentication.** No password is verified or stored; the session lives in `localStorage`. Not secure, not for real data.
- **No real monitoring or AI.** Executions are generated from a fixed seed; issues and insights are hand-written examples.
- **Recovery is never executed.** Approvals run a local dry-run animation and are stored only in the browser.
- **Browser-local persistence.** Settings, decisions, dismissed insights and muted workflows live in `localStorage` and aren't shared between users or devices.
- **Execution history** covers a 7-day sample (up to 28 runs per workflow); aggregate counters cover 30 days.
- **Hash routing** (`#/app`) is used for static hosting; switch to `BrowserRouter` once a server handles SPA fallbacks.
- End-to-end scripts live in `tests/e2e/` (Playwright) but are not yet wired into `npm scripts` or CI; no unit tests yet.

## Recommended Phase 2 architecture

```
 Platforms (n8n, Zapier, Make, Airflow, GH Actions, LangGraph, custom agents)
        │  webhooks / polling connectors / SDK (OpenTelemetry-style spans)
        ▼
 Ingestion API ──► Queue (Kafka / SQS / Redis Streams)
        │
        ├─► Normaliser  → Postgres (workflows, executions, steps, issues, audit)
        │                 + time-series store (ClickHouse / Timescale) for metrics & logs
        ├─► Detector    → rules + anomaly detection → groups failures into Issues
        └─► Analyst     → LLM root-cause + insights (evidence-grounded, confidence-scored)
                              │
 Approval service ◄───────────┘  policies, RBAC, human approval, full audit log
        │
 Executor (isolated workers) → scoped, per-action credentials from a vault;
                               dry-run first, idempotency keys, automatic rollback
```

1. **API layer** — TypeScript (NestJS/Fastify) or Python (FastAPI) exposing REST/OpenAPI that matches `src/types`. Replace the bodies in `src/services/api.ts` with `fetch` calls; adopt TanStack Query in place of `useQuery`.
2. **Identity** — OIDC provider (Auth0, Clerk, Cognito, Keycloak) with SSO/SAML and SCIM for Enterprise; RBAC roles Owner / Admin / Operator / Viewer (already in the `User` type).
3. **Multi-tenancy** — workspace ID on every row, Postgres row-level security, per-tenant encryption keys.
4. **Connectors** — read-only monitoring credentials kept separate from write credentials; secrets in a vault (AWS Secrets Manager / HashiCorp Vault), never returned to the browser.
5. **Real-time** — WebSocket or SSE channel for execution events and approval requests.
6. **AI analysis** — run server-side only; ground every hypothesis in retrieved execution evidence, store prompts and outputs for audit, and keep the confidence and "evidence" fields the UI already renders.
7. **Safe recovery** — policy engine (e.g. OPA) decides what needs approval; executor runs in isolated workers with dry-run, idempotency and rollback; every action written to an append-only audit log.
8. **Quality** — Vitest + Testing Library for components, Playwright end-to-end in CI, contract tests between API and frontend types.
