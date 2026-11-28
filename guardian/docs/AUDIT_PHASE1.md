# GUARDIAN Phase 1: Audit Report

Date: 2026-11-28 · Scope: everything under `guardian/` · Method: code review + automated browser testing (Playwright) against the production build, at desktop (1440px), tablet (820px) and mobile (375px).

## 1. Results at a glance

| # | Question | Result |
|---|----------|--------|
| 1 | All routes work? | Yes. 22 routes/states per viewport, plus 71 unique internal links crawled; no dead links, no "not found" pages |
| 2 | Buttons and interactive elements functional? | Yes. 31 scripted user flows pass (login, filters, approvals, theme, mobile nav, etc.) |
| 3 | Search, filters, tabs, dropdowns? | Yes |
| 4 | Forms validated? | Yes: login, signup, forgot password, profile, workspace, Slack URL, password change, approval/reject dialogs |
| 5 | Dashboard data consistent? | Yes. Counts reconcile with workflows (2 workflows, 1 pending approval, 2 open issues) |
| 6 | Broken components/imports? | None. `tsc --strict` and the production build pass |
| 7 | Console errors/warnings? | None |
| 8 | Desktop / tablet / mobile? | No horizontal overflow on any page at any size |
| 9 | UI consistent? | Yes (one design-token system for dark and light) |
| 10 | Simulated features labelled? | Yes, with gaps fixed (see below) |

## 2. Bugs and gaps found, and what was done

| # | Finding | Severity | Fix |
|---|---------|----------|-----|
| 1 | **Dependency vulnerability:** `react-router-dom` 6.28 had known high-severity open-redirect issues | High | Upgraded to 6.30.6 (same major version, no code changes needed) |
| 2 | **CSV injection:** exported cells starting with `= + - @` can run as formulas in Excel/Sheets | Medium | `lib/csv.ts` now neutralises such cells |
| 3 | **No page handled a failed data load.** `useQuery` returned `error`, but every screen ignored it, so a real API failure would show an endless skeleton or a blank page | High for Phase 2 | New `ErrorState` component with "Try again"; wired into Dashboard, Workflows, Workflow detail, Executions, Execution detail, Failure Center, Insights |
| 4 | **Components bypassed the service layer** and imported demo data directly (global search, notification menu, workflow tab counts, insight links, issues state) | High for Phase 2 | All now call `services/api.ts`. Only the static platform catalogue is still imported directly (reference data, fine) |
| 5 | Login/session logic was buried in `AuthContext` | Medium | Extracted to `services/auth.ts` behind an `AuthService` interface; Phase 2 swaps only that file |
| 6 | Settings controls that do nothing in Phase 1 (retention, session timeout, 2FA, default environment) were not all labelled | Low | Card descriptions now say they are stored, not enforced |
| 7 | Toggle switches exposed no accessible name | Low | Added `aria-label` |
| 8 | `IS_DEMO` existed but was hard-coded and unused | Low | Now driven by `VITE_USE_MOCK_API` |
| 9 | Environment handling was ad hoc (`import.meta.env` read in `App.tsx`) | Low | `config/env.ts` is the only reader; `.env.example` added |

Fixed earlier in Phase 1 (already shipped): post-login redirect ignoring the originally requested page; mobile overflow on the workflows list; router future-flag warnings.

## 3. Remaining limitations (not bugs, by design for Phase 1)

- No backend: all data is generated in the browser from `src/data`. Sign-in is simulated and not secure.
- Approvals run a local dry-run and never execute anything.
- Settings, decisions and dismissed insights live in `localStorage` (per browser, not shared).
- `ErrorState` is wired and type-checked, but cannot be exercised end to end until a real API can fail.
- Remaining `npm audit` items: `react-router` (moderate; fix needs React Router v7, a breaking upgrade, planned in Phase 2 step 2) and `esbuild` (dev server only, via Vite 5). Neither is exploitable in the current static app: no server-side rendering, and navigation targets are fixed internal paths.
- No unit/component tests; end-to-end scripts are in `tests/e2e/` but not yet wired into `npm scripts` or CI.
- No ESLint/Prettier config.
- No Content-Security-Policy yet (must be set as an HTTP header by the host; see `PHASE2_PLAN.md`).
- Landing page "Security" and "Pricing" sections describe intended design and indicative plans, and say so. They must be re-reviewed before launch so nothing is claimed that is not built.

## 4. Where demo data still lives (integration-readiness map)

| Area | Source today | After Phase 2 |
|------|--------------|---------------|
| Workflows list/detail | `api.ts` → `data/workflows.ts` | `GET /workflows`, `GET /workflows/:id` |
| Executions, steps, logs | `api.ts` → `data/executions.ts` (seeded generator) | `GET /executions`, `GET /executions/:id` |
| Dashboard numbers and charts | `api.ts` (`getOverview`, `getDailyStats`) | `GET /dashboard/overview`, `GET /dashboard/daily-stats` (aggregated in SQL) |
| Issues / Failure Center | `api.ts` → `data/issues.ts`, decisions in `localStorage` | `GET /failures`, `POST /failures/:id/decisions` |
| Insights | `api.ts` → `data/insights.ts` | `GET /insights` (generated server-side) |
| Activity / notifications | `api.ts` → `data/insights.ts` | `GET /notifications` |
| Auth/session | `services/auth.ts` (simulated) | Server session via cookie, `GET /auth/me` |
| Profile, workspace, notification, security settings | `localStorage` via `PreferencesContext` | `GET/PATCH /me`, `/workspaces/:id`, `/me/settings` |
| Theme, density, reduce-motion | `localStorage` | Keep local, optionally sync to `user_settings` |
| Platform catalogue | `data/platforms.ts` | Keep static (reference data) |

## 5. How to re-run the audit

```bash
cd guardian
npm run build && npx vite preview --port 4173 &
node tests/e2e/audit.cjs    # routes, overflow, labels, dead links (3 viewports)
node tests/e2e/flows.cjs    # 31 user-flow checks
```
Both scripts need Playwright installed (`npm i -D playwright`) and are not yet part of `npm test`.
