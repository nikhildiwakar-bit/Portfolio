// End-to-end regression flows (Playwright). Run: npm run build && npx vite preview --port 4173, then
//   node tests/e2e/flows.cjs   (needs `playwright` installed; not yet wired into npm scripts)
const { chromium } = require('playwright');
const B = 'http://localhost:4173/';
const OUT = process.env.SHOTS || '/tmp';
const results = [];
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // Auth guard + validation
  await p.goto(B + '#/app/workflows');
  await p.waitForURL(/#\/login/);
  check('unauthenticated /app redirects to login', p.url().includes('#/login'));
  await p.getByRole('button', { name: 'Sign in', exact: true }).click();
  check('login shows validation errors', (await p.getByText('Email is required.').count()) === 1 && (await p.getByText('Password is required.').count()) === 1);
  await p.getByLabel('Work email').fill('not-an-email');
  check('live email validation', (await p.getByText('Enter a valid email address.').count()) === 1);
  await p.getByLabel('Work email').fill('jane.doe@acme.io');
  await p.getByLabel('Password', { exact: true }).fill('longenough1');
  await p.getByRole('button', { name: 'Sign in', exact: true }).click();
  await p.waitForURL(/#\/app\/workflows/);
  check('login returns to originally requested page', p.url().includes('#/app/workflows'));
  check('user name derived from email', (await p.getByRole('button', { name: 'Account menu' }).innerText()).trim() === 'JD');

  // Workflows search & filters
  await p.waitForTimeout(600);
  await p.getByLabel('Search workflows').fill('finance');
  await p.waitForTimeout(800);
  const rows = await p.locator('table tbody tr').count();
  check(`search "finance" filters list (${rows} rows)`, rows === 1);
  await p.getByLabel('Search workflows').fill('');
  await p.getByLabel('Filter by platform').selectOption('zapier');
  await p.waitForTimeout(800);
  check('platform filter (zapier → 1)', (await p.locator('table tbody tr').count()) === 1);
  await p.getByRole('button', { name: 'Clear' }).click();
  await p.getByRole('tab', { name: /Failing/ }).click();
  await p.waitForTimeout(800);
  check('status tab (failing → 1)', (await p.locator('table tbody tr').count()) === 1);
  await p.getByRole('button', { name: /Health/ }).click();
  check('sortable column sets aria-sort', (await p.locator('th[aria-sort="descending"]').count()) === 1);

  // Detail navigation + tabs
  await p.getByRole('link', { name: 'Invoice sync to ledger' }).click();
  await p.waitForURL(/wf_invoice_sync/);
  await p.getByRole('tab', { name: /Executions/ }).click();
  await p.getByLabel('Filter executions by status').selectOption('failed');
  const failedRows = await p.locator('table tbody tr').count();
  check(`workflow execution status filter (${failedRows} failed)`, failedRows > 0 && (await p.locator('table tbody tr', { hasText: 'Success' }).count()) === 0);
  await p.locator('table tbody tr a').first().click();
  await p.waitForURL(/#\/app\/executions\/ex_/);
  check('execution detail shows error summary', (await p.getByText(/401 Unauthorized|mismatch/).count()) > 0);
  await p.getByRole('tab', { name: /Logs/ }).click();
  await p.getByRole('button', { name: 'error', exact: true }).click();
  check('log level filter', (await p.locator('[role=tabpanel] span.uppercase', { hasText: 'info' }).count()) === 0);

  // Failure center approval flow
  await p.goto(B + '#/app/failures?issue=iss_1042');
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Approve' }).first().click();
  await p.getByRole('button', { name: 'Approve & simulate' }).click();
  check('approval requires acknowledgement', (await p.getByText('Please confirm you understand this is a simulation.').count()) === 1);
  await p.getByLabel(/I understand this approval runs a simulation/).check();
  await p.getByRole('button', { name: 'Approve & simulate' }).click();
  await p.getByRole('button', { name: 'Done' }).waitFor({ timeout: 5000 });
  await p.waitForFunction(() => !document.querySelector('[role=dialog] button[disabled]'), null, { timeout: 5000 });
  await p.screenshot({ path: OUT + '/approval-sim.png' });
  await p.getByRole('button', { name: 'Done' }).click();
  check('issue moves to Approved', (await p.getByText(/Approved by .* \(simulated\)/).count()) === 1);
  check('pending badge disappears after the only approval', (await p.getByLabel(/pending approvals/).count()) === 0);
  // reject requires reason
  await p.goto(B + '#/app/failures?issue=iss_1043');
  await p.getByRole('button', { name: 'Reject' }).first().click();
  await p.getByRole('button', { name: 'Reject action' }).click();
  check('reject requires reason', (await p.getByText(/Please give a reason/).count()) === 1);
  await p.getByLabel('Reason for rejection').fill('Vendor fix scheduled');
  await p.getByRole('button', { name: 'Reject action' }).click();
  check('rejection recorded', (await p.getByText(/Rejected by .* — “Vendor fix scheduled”/).count()) === 1);

  // Command palette
  await p.keyboard.press('Control+k');
  await p.getByRole('combobox', { name: 'Search' }).fill('lead');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  check('command palette navigates to workflow', p.url().includes('wf_lead_enrich'));

  // Insights modal + dismiss
  await p.goto(B + '#/app/insights');
  await p.waitForTimeout(600);
  const before = await p.locator('h2').count();
  await p.getByRole('button', { name: 'Dismiss' }).first().click();
  check('dismiss insight', (await p.locator('h2').count()) === before - 1);
  await p.getByRole('button', { name: /Details/ }).first().click();
  await p.getByRole('dialog').waitFor({ timeout: 3000 }).catch(() => {});
  check('insight detail modal opens', (await p.getByRole('dialog').count()) === 1);
  await p.keyboard.press('Escape');
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  check('Escape closes modal', (await p.getByRole('dialog').count()) === 0);

  // Settings
  await p.goto(B + '#/app/settings?tab=workspace');
  await p.getByLabel('Workspace URL').fill('Bad Slug!');
  await p.getByRole('button', { name: 'Save changes' }).click();
  check('workspace slug validation', (await p.getByText(/lowercase letters/).count()) === 1);
  await p.getByLabel('Workspace URL').fill('acme-ops');
  await p.getByLabel('Workspace name').fill('Acme Operations');
  await p.getByRole('button', { name: 'Save changes' }).click();
  await p.waitForTimeout(200);
  check('workspace name saved & shown in sidebar', (await p.locator('aside').getByText('Acme Operations').count()) === 1);
  await p.goto(B + '#/app/settings?tab=appearance');
  await p.getByRole('radio', { name: /Light/ }).click();
  check('light theme applied', !(await p.evaluate(() => document.documentElement.classList.contains('dark'))));
  await p.screenshot({ path: OUT + '/light-settings.png' });
  await p.goto(B + '#/app');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + '/light-dashboard.png' });
  await p.getByRole('button', { name: 'Switch to dark theme' }).click();
  check('topbar theme toggle', await p.evaluate(() => document.documentElement.classList.contains('dark')));

  // Notifications dropdown
  await p.getByRole('button', { name: /Notifications/ }).click();
  check('notifications menu opens', (await p.getByRole('menu', { name: 'Notifications' }).count()) === 1);
  await p.keyboard.press('Escape');

  // Logout
  await p.getByRole('button', { name: 'Account menu' }).click();
  await p.getByRole('menuitem', { name: 'Sign out' }).click();
  await p.waitForURL(/#\/login/);
  check('sign out', p.url().includes('#/login'));

  // Signup validation
  await p.goto(B + '#/signup');
  await p.getByRole('button', { name: 'Create account' }).click();
  check('signup validation (6 errors)', (await p.locator('[role=alert]').count()) === 6);

  // Mobile nav
  const m = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  m.on('pageerror', (e) => errors.push(e.message));
  await m.goto(B + '#/login');
  await m.getByRole('button', { name: 'Fill in demo account' }).click();
  await m.getByRole('button', { name: 'Sign in', exact: true }).click();
  await m.waitForURL(/#\/app$/);
  await m.getByRole('button', { name: 'Open navigation' }).click();
  await m.screenshot({ path: OUT + '/mobile-nav.png' });
  await m.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: 'Failure Center' }).click();
  await m.waitForURL(/failures/);
  check('mobile nav navigates and closes', (await m.getByRole('dialog', { name: 'Navigation' }).count()) === 0);
  await m.getByRole('button', { name: /Ledger API authentication failures/ }).click();
  await m.waitForTimeout(300);
  check('mobile issue detail opens in drawer', (await m.getByRole('dialog').count()) === 1);
  await m.screenshot({ path: OUT + '/mobile-issue.png' });
  await m.goto(B + '#/');
  await m.getByRole('button', { name: 'Open menu' }).click();
  await m.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Pricing' }).click();
  await m.waitForTimeout(900);
  check('landing mobile menu scrolls to section', (await m.evaluate(() => window.scrollY)) > 1000);

  await browser.close();
  console.log(results.join('\n'));
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No runtime errors');
})().catch((e) => { console.log(results.join('\n')); console.error('ABORTED:', e.message); process.exit(1); });
