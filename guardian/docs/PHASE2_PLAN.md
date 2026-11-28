# GUARDIAN Phase 2: Technical Plan

Written to learn from, not only to follow. Each decision has a "Why" in plain language. Nothing here is built yet.

## 1. The big picture

Today the browser does everything: it invents the data and pretends to log you in. In Phase 2 a **server** becomes the single source of truth, and the browser only asks it for things.

```
 Browser (React, what exists today)
      │  HTTPS + secure cookie
      ▼
 API server  ── checks: who are you? (authentication)
      │          are you allowed? (authorization)
      │          is the input valid? (validation)
      ▼
 PostgreSQL database  (users, workspaces, workflows, executions, failures…)
      ▲
      │  later (Phase 3): connectors pull/receive data from n8n, Zapier, etc.
```

**Why a server at all?** Anything in the browser can be read and changed by the person using it. Passwords, permissions, and other customers' data must be protected where users cannot tamper with them.

## 2. What the current frontend already gives us

Phase 1 was built so Phase 2 is mostly "swap the engine, keep the car":

| Piece | Phase 1 | Phase 2 change |
|-------|---------|----------------|
| `services/api.ts` | Returns demo data | Same functions, call the real API instead |
| `services/http.ts` | Ready, unused | Used by `api.ts` (errors, timeouts, cookies) |
| `services/auth.ts` | Simulated | Real login/signup/logout against the server |
| `config/env.ts`, `.env.example` | Added | `VITE_USE_MOCK_API=false` + `VITE_API_BASE_URL` |
| `types/index.ts` | Domain model | Becomes the API contract (see §6) |
| `ErrorState`, skeletons, `EmptyState` | Exist on every data page | Work as-is for real failures |
| `RequireAuth` route guard | Checks local session | Checks server session (UX only; the server enforces) |

**Why keep demo mode?** `VITE_USE_MOCK_API=true` keeps the app working with no backend (demos, UI work, tests) while the real API is built endpoint by endpoint.

## 3. Recommended technology (and why)

| Layer | Recommendation | Why (simple version) |
|-------|----------------|----------------------|
| Language | **TypeScript** on the server too | You already write it; one language means shared types and less to learn |
| Server framework | **Fastify** (Node 22) | Small, fast, clear structure, built-in input validation hooks. NestJS is more opinionated and heavier to learn |
| Validation | **Zod** | Describe the shape of valid data once; reuse it for server checks and TypeScript types |
| Database | **PostgreSQL** (hosted: Neon or Supabase) | Reliable relational database; hosted means no server to maintain; Row Level Security gives a safety net for multi-tenant data |
| DB access | **Drizzle ORM** (or Prisma) | Write tables in TypeScript, get migrations and type-safe queries |
| Authentication | **Managed provider first** (Supabase Auth, Clerk or Auth0), custom later only if needed | Passwords, resets, MFA, and sessions are easy to get subtly wrong. Do not invent this |
| Session style | **httpOnly secure cookie** | JavaScript cannot read it, so a script injected into the page cannot steal it |
| Frontend data fetching | **TanStack Query** | Gives caching, retries and refresh for free; replaces our small `useQuery` |
| Background jobs (Phase 3) | pg-boss or BullMQ | For ingesting executions and running analysis without slowing requests |
| Hosting | Frontend: Vercel/Netlify/Cloudflare Pages. API: Render/Fly.io/Railway | Simple deploys, HTTPS included |

Alternative if you prefer Python: **FastAPI + SQLAlchemy + Pydantic**. It is a good fit later for AI analysis, but means two languages. Recommendation: stay on TypeScript for Phase 2, add a Python service in Phase 3 only if the AI work needs it.

## 4. Authentication and authorization (the two words people mix up)

- **Authentication** = *who are you?* (login).
- **Authorization** = *what are you allowed to do?* (permissions).

Flow:
1. User logs in; the server verifies the password (hashed with argon2/bcrypt, never stored in plain text) and sets an httpOnly cookie.
2. On page load the app calls `GET /auth/me`. A 200 means signed in; a 401 means go to `/login`.
3. Every API request carries the cookie. The server looks up the user and **the workspace they belong to**.
4. Roles per workspace: `owner`, `admin`, `operator`, `viewer` (already in the `User` type). Example: only operator and above can approve a recovery action; viewers can only read.

**Why check on the server when the frontend already hides pages?** Hiding a button is only politeness. Anyone can call the API directly. `RequireAuth` stays for good user experience, but the server is the real gatekeeper.

## 5. Proposed database (not created yet)

Conventions: every table has `id` (UUID), `created_at`, `updated_at`. Every table that belongs to a customer has `workspace_id`, so one company can never see another's rows.

### Entity relationships

```mermaid
erDiagram
  users ||--|| profiles : has
  users ||--o{ workspace_members : joins
  workspaces ||--o{ workspace_members : has
  workspaces ||--o{ connections : owns
  workspaces ||--o{ workflows : owns
  connections ||--o{ workflows : "feeds"
  workflows ||--o{ executions : runs
  executions ||--o{ execution_steps : contains
  executions ||--o{ execution_logs : writes
  workflows ||--o{ failures : "has"
  failures }o--o{ executions : "groups (failure_executions)"
  failures ||--o{ recovery_actions : suggests
  recovery_actions ||--o{ approval_decisions : "decided by"
  users ||--o{ approval_decisions : makes
  users ||--o{ notifications : receives
  users ||--|| user_settings : has
  workspaces ||--|| workspace_settings : has
  workspaces ||--o{ insights : gets
  workspaces ||--o{ audit_log : records
```

### Tables and purpose

| Table | Purpose | Key columns |
|-------|---------|-------------|
| **users** | Login identity. Created by your auth provider or by you | `email` (unique), `password_hash` (only if self-managed), `email_verified_at`, `last_login_at`, `disabled_at` |
| **profiles** | Public-facing details, kept separate from login data | `user_id` (1:1), `full_name`, `job_title`, `timezone`, `avatar_url` |
| **workspaces** | One company/team. The **tenant boundary** for all data | `name`, `slug` (unique), `region`, `plan`, `created_by` |
| **workspace_members** | Who belongs to which workspace, and their role | `workspace_id`, `user_id`, `role` (owner/admin/operator/viewer). Unique (workspace, user) |
| **connections** | A linked automation platform account (n8n, Zapier…). Phase 3 uses it | `workspace_id`, `platform`, `name`, `credential_ref` (a pointer into a secrets vault, never the secret itself), `status`, `last_synced_at` |
| **workflows** | One monitored automation | `workspace_id`, `connection_id`, `external_id` (the platform's own ID), `name`, `description`, `platform`, `environment`, `status`, `owner_name`, `team`, `schedule`, `tags[]`, `health_score`, `paused_at`. Unique (connection, external_id) |
| **executions** | One run of a workflow | `workspace_id`, `workflow_id`, `external_id`, `status`, `trigger`, `started_at`, `finished_at`, `duration_ms`, `error_category`, `error_summary`. Index (workflow_id, started_at DESC) |
| **execution_steps** | Per-step result inside a run (powers the step timeline) | `execution_id`, `position`, `name`, `status`, `started_at`, `duration_ms`, `message` |
| **execution_logs** | Raw log lines | `execution_id`, `ts`, `level`, `message` (redacted). Largest table; partition by month and apply retention |
| **failures** | A grouped, detected problem (the UI calls this an "issue"). The Failure Center reads this | `workspace_id`, `workflow_id`, `title`, `severity`, `category`, `status`, `detected_at`, `occurrences`, `summary`, `root_cause_hypothesis`, `root_cause_confidence`, `root_cause_evidence` (JSON), `resolved_at` |
| **failure_executions** | Join table: which runs belong to a failure (many-to-many) | `failure_id`, `execution_id` |
| **recovery_actions** | Suggested fixes for a failure | `failure_id`, `title`, `description`, `risk`, `requires_approval`, `estimated_impact`, `status` (suggested/approved/rejected/executed/failed) |
| **approval_decisions** | The human decision on an action. Never edited, only added | `recovery_action_id`, `decided_by`, `outcome`, `note`, `decided_at` |
| **insights** | Analysis output shown on AI Insights | `workspace_id`, `kind`, `title`, `summary`, `detail`, `impact`, `confidence`, `metric` (JSON), `recommendations` (JSON), `generated_by` (rule/model + version), `dismissed_at` |
| **notifications** | In-app alerts per user | `user_id`, `workspace_id`, `kind`, `title`, `detail`, `href`, `read_at` |
| **user_settings** | Per-person preferences | `user_id` (1:1), `theme`, `density`, `reduce_motion`, `notify_email_critical`, `notify_approvals`, `notify_digest`, `notify_weekly`, `notify_in_app_all` |
| **workspace_settings** | Per-company settings | `workspace_id` (1:1), `default_environment`, `retention_days`, `require_approval_for_all` (must stay true initially), `session_timeout_mins`, `mfa_required` |
| **audit_log** | Append-only record of who did what | `workspace_id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` (JSON), `ip`, `created_at` |

Design decisions:
- **`profiles` separate from `users`:** login data is sensitive; profile data is shown around the app. Splitting limits accidental leaks.
- **`workspace_members` instead of a `workspace_id` on users:** one person can belong to several companies (consultants, agencies).
- **Slack webhook URL / API keys are NOT in `workspace_settings`.** They are secrets: keep them encrypted in a secrets store and store only a reference. In Phase 1 the Slack URL sits in `localStorage`, which is not acceptable for real data.
- **`approval_decisions` is separate and append-only:** you can always answer "who approved this, when, and why".
- **Aggregates (dashboard numbers):** compute with SQL `GROUP BY` or a daily summary table, never by downloading all executions to the browser.
- **Row Level Security (RLS):** a database rule "a row is visible only if its `workspace_id` matches the caller's workspace". If a developer forgets a filter in code, the database still protects the data.

## 6. API structure

Versioned REST under `/v1`, JSON, cookies for auth. Mirrors the functions already in `services/api.ts`:

| Frontend function | Endpoint |
|-------------------|----------|
| `authService.login/signup/logout` | `POST /v1/auth/login`, `/signup`, `/logout` |
| `authService.getSession` | `GET /v1/auth/me` |
| `authService.requestPasswordReset` | `POST /v1/auth/password-reset` |
| `authService.updateProfile` | `PATCH /v1/me` |
| `listWorkflows(query)` | `GET /v1/workflows?search=&status=&platform=&environment=&cursor=` |
| `getWorkflow(id)` | `GET /v1/workflows/:id` |
| `listExecutions(query)` | `GET /v1/executions?workflowId=&status=&search=&since=&cursor=` |
| `getExecution(id)` | `GET /v1/executions/:id` (includes steps and logs) |
| `getOverview`, `getDailyStats` | `GET /v1/dashboard/overview`, `/dashboard/daily-stats?days=` |
| `listIssues` | `GET /v1/failures` |
| (approve/reject) | `POST /v1/recovery-actions/:id/decisions` → `{ outcome, note }` |
| (mark resolved) | `POST /v1/failures/:id/resolve` |
| `listInsights` | `GET /v1/insights`; `POST /v1/insights/:id/dismiss` |
| `getActivity` | `GET /v1/notifications`; `POST /v1/notifications/read` |
| Settings | `GET/PATCH /v1/workspaces/:id`, `GET/PATCH /v1/me/settings` |

Rules every endpoint follows:
- **Consistent errors:** `{ "error": { "code": "validation_failed", "message": "…", "fields": { "email": "…" } } }`. This is exactly what `ApiError` in `services/http.ts` parses.
- **Pagination:** cursor-based for executions/logs (offset paging breaks on fast-growing data). The Executions page already has a "Load more" pattern.
- **Validation:** Zod schema on every input (body, query, params). Reject unknown fields.
- **Types as contract:** put Zod schemas in a shared package (`packages/shared`) and derive `src/types` from them, so frontend and backend cannot drift apart.

## 7. Frontend integration plan

1. **Env/config:** done (`config/env.ts`, `.env.example`).
2. **HTTP client:** done (`services/http.ts`); used once endpoints exist.
3. **Per-function switch** in `services/api.ts`:
   ```ts
   export async function listWorkflows(q = {}) {
     if (env.useMockApi) return mockListWorkflows(q);   // current code, moved
     return request<Workflow[]>(`/v1/workflows?${toQuery(q)}`);
   }
   ```
   This lets you convert one endpoint at a time and keep everything else working.
4. **Auth:** add `apiAuth` implementing `AuthService`; choose it when `useMockApi` is false.
5. **Protected routes:** `AuthProvider` calls `getSession()` on load and exposes `status: 'loading' | 'signedIn' | 'signedOut'`. `RequireAuth` shows a loader while `loading`, then redirects. On any 401 response, clear the user and go to `/login`.
6. **Data fetching:** replace `hooks/useQuery.ts` with TanStack Query. Keep the same call shape (`data`, `loading`, `error`, `refetch`) to avoid touching pages much.
7. **Mutations:** approvals, resolving, dismissing, settings, profile become API calls with visible loading, success toast, and error handling (the approval dialog already has the right states).
8. **Remove local-only state:** decisions/resolved/dismissed (`localStorage`) move to the server. Keep theme/density local.
9. **Remove demo labels per feature** as each becomes real (`DemoTag`, "Simulated" notices). Keep the "Simulated AI" label until a real analysis backend exists.
10. **Router:** upgrade React Router to v7 (clears the last moderate advisory), and move from `HashRouter` to `BrowserRouter` once the host serves the app for all paths.

## 8. Security review

| Area | Current Phase 1 state / risk | Recommendation |
|------|------------------------------|----------------|
| **Authentication** | Fake: any email + 8 chars signs in; session in `localStorage` | Managed auth provider; httpOnly + Secure + SameSite cookies; argon2/bcrypt hashing; email verification; password reset with single-use expiring tokens; MFA; login rate limiting and lockout |
| **Authorization** | Client-side role label only; nothing enforced | Server checks role on every request; deny by default; RLS in the database; test "user A cannot read workspace B" explicitly |
| **API protection** | None | HTTPS only; CORS limited to your frontend origin; CSRF protection (SameSite cookies + CSRF token for state-changing calls); rate limiting; request size limits; security headers (Helmet) |
| **Env variables / secrets** | `VITE_*` values are public. None are secret today | Secrets (DB URL, auth keys, connector credentials) live only on the server or in a secrets manager. Never prefix a secret with `VITE_`. Keep `.env*` in `.gitignore` (done); rotate any key that is ever committed |
| **Connector credentials** (Phase 3) | n/a | Store encrypted, reference by ID, read-only scopes by default, separate write scope for recovery |
| **User data privacy** | Settings and Slack webhook in browser storage | Collect the minimum; redact payloads and logs (emails, tokens, card numbers) before storing; retention per workspace; account and data deletion; no PII in logs or URLs; privacy policy before launch |
| **Input validation** | Client-side only (user-friendly, not secure) | Re-validate everything on the server with Zod; parameterised queries (ORM) to prevent SQL injection; escape output (React does by default; the code has no `dangerouslySetInnerHTML`) |
| **Browser protections** | No CSP | Set `Content-Security-Policy` and other headers at the host; self-host fonts to tighten CSP |
| **Recovery actions** | Simulated | Server-side executor only; policy check, approval check, idempotency keys, dry-run first, audit log entry before and after |
| **Dependencies** | Prod high-severity fixed; 1 moderate + dev-only items remain | Enable Dependabot/`npm audit` in CI; upgrade React Router to v7 and Vite to a current major early in Phase 2 |
| **CSV export** | Fixed formula injection | Keep; apply the same rule to any future server-side export |
| **Open redirects** | Post-login `from` path is only accepted if it starts with `/app` | Keep; on the server, whitelist redirect targets |

## 9. Recommended project layout

```
guardian/                (existing frontend, unchanged location)
guardian-api/            (new, Phase 2)
  src/
    server.ts            start Fastify, register plugins
    config/env.ts        validate env vars with Zod at startup
    plugins/             auth, cors, rate-limit, error handler
    modules/
      auth/  workflows/  executions/  failures/  insights/  notifications/  settings/
        routes.ts  service.ts  schema.ts  repository.ts
    db/
      schema.ts          Drizzle tables (section 5)
      migrations/
  tests/
packages/shared/         (optional) Zod schemas + derived types used by both
```
Why modules? Each feature keeps routes, rules, validation and database queries together, so you can learn one feature at a time.

## 10. Exact implementation steps

Each step is small, testable, and leaves the demo working.

**Step 0: Prepare (½ day)**
- Add ESLint + Prettier; wire `tests/e2e` into an npm script; add a GitHub Actions workflow running `tsc`, build and tests.
- Upgrade Vite and React Router (v7); rerun audit and flows.

**Step 1: Backend skeleton (1–2 days)**
- Create `guardian-api` with Fastify, Zod-validated env, health endpoint, global error handler returning the standard error shape.
- Connect to a hosted Postgres; set up Drizzle and the migration workflow.

**Step 2: Auth + users (3–5 days)**
- Tables: `users`, `profiles`, `workspaces`, `workspace_members`, `user_settings`, `workspace_settings`.
- Endpoints: signup, login, logout, `me`, password reset. Cookie sessions, rate limiting, CSRF.
- Frontend: `apiAuth`, session bootstrap with loading state, real 401 handling. Keep simulated auth behind `VITE_USE_MOCK_API=true`.
- Tests: wrong password, expired session, cross-workspace access denied.

**Step 3: Read-only data (4–6 days)**
- Tables: `connections`, `workflows`, `executions`, `execution_steps`, `execution_logs`.
- Seed script that inserts the current demo data **per workspace** so screens look identical but come from the database.
- Endpoints: workflows, executions, dashboard aggregates. Switch each function in `api.ts` one at a time; add RLS.

**Step 4: Failures and approvals (4–6 days)**
- Tables: `failures`, `failure_executions`, `recovery_actions`, `approval_decisions`, `audit_log`.
- Endpoints for failures, decisions, resolve. Server enforces role + "approval required". Decisions are recorded only; **execution still simulated**.
- Frontend: move decisions off `localStorage`.

**Step 5: Settings, notifications, insights storage (3–4 days)**
- Profile/workspace/user settings endpoints; notifications; store insights (still seeded, labelled simulated).

**Step 6: Hardening and launch checklist (3–5 days)**
- Security headers/CSP, CORS, backups, logging without PII, monitoring, privacy policy and terms, account deletion, load test the list endpoints, review the landing page claims against what is really built.

**Phase 3 preview (separate plan):** one real connector (recommend n8n, whose API is open) that ingests executions read-only; detection rules; then AI analysis; then real, approved, audited recovery.

## 11. Risks to address before backend integration

| Risk | Why it matters | Mitigation |
|------|----------------|------------|
| **Building auth yourself** | Common source of breaches | Use a managed provider |
| **Multi-tenant data leaks** | One missing filter exposes another company's data | `workspace_id` everywhere + RLS + automated cross-tenant tests |
| **Frontend/backend type drift** | Silent bugs when shapes change | Shared Zod schemas |
| **Log volume** | `execution_logs` grows fastest; slow and costly | Partition by month, retention per workspace, index carefully |
| **Sensitive payloads** | Logs can contain customer secrets or personal data | Redact on ingest; store minimal fields |
| **Real recovery actions** | A wrong automated action can duplicate payments or delete data | Keep approval mandatory, dry-run first, idempotency keys, audit trail; start with read-only monitoring only |
| **AI claims** | Presenting guesses as facts destroys trust | Keep confidence + evidence visible; label model-generated content; never auto-execute |
| **Product risk** | No proof yet that customers will pay | Show the demo to 5–10 teams using n8n/Zapier/AI agents before spending months on Phase 3 |
| **Scope creep** | Eight platforms at once is a trap | One platform, one niche, one paying design partner first |
| **Dependencies** | Outdated packages carry known holes | CI audit, Dependabot, upgrade router/Vite early |
| **Hash URLs** | `/#/app` looks unusual and complicates analytics/SEO | Move to `BrowserRouter` when the host supports it |
| **Legal/privacy** | You will hold other companies' operational data | Privacy policy, data processing terms, region choice, deletion process |
