// Route sweep: console errors, horizontal overflow, labels, dead links at 3 viewport sizes.
// Run against `npm run preview` on port 4173: node tests/e2e/audit.cjs
const { chromium } = require('playwright');
const B = 'http://localhost:4173/';
(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const vp of [{ n: 'desktop', w: 1440, h: 900 }, { n: 'tablet', w: 820, h: 1180 }, { n: 'mobile', w: 375, h: 812 }]) {
    const p = await (await browser.newContext({ viewport: { width: vp.w, height: vp.h } })).newPage();
    p.on('console', m => ['error', 'warning'].includes(m.type()) && out.push(`[${vp.n}] console.${m.type()}: ${m.text().slice(0, 160)}`));
    p.on('pageerror', e => out.push(`[${vp.n}] pageerror: ${e.message}`));
    // public pages
    const pub = ['/', '/login', '/signup', '/forgot-password'];
    const hrefs = new Set();
    for (const r of pub) { await p.goto(B + '#' + r); await p.waitForTimeout(500); }
    await p.goto(B + '#/login');
    await p.getByRole('button', { name: 'Fill in demo account' }).click();
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForURL(/#\/app$/);
    await p.goto(B + '#/app/executions'); await p.waitForTimeout(900);
    const exId = await p.locator('a[href*="#/app/executions/ex_"]').first().getAttribute('href');
    const routes = ['/app', '/app/workflows', '/app/workflows/wf_invoice_sync', '/app/workflows/wf_lead_enrich', '/app/workflows/wf_invoice_sync?tab=executions', '/app/workflows/wf_invoice_sync?tab=issues', '/app/executions', exId.replace('#', ''), '/app/failures', '/app/failures?issue=iss_1042', '/app/failures?issue=iss_1043', '/app/insights', '/app/insights?insight=ins_01', '/app/settings?tab=profile', '/app/settings?tab=workspace', '/app/settings?tab=notifications', '/app/settings?tab=appearance', '/app/settings?tab=security'];
    for (const r of [...pub, ...routes]) {
      await p.goto(B + '#' + r); await p.waitForTimeout(800);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 0) out.push(`[${vp.n}] overflow ${ov}px ${r}`);
      const a11y = await p.evaluate(() => {
        const bad = [];
        document.querySelectorAll('button').forEach(b => { if (!(b.innerText || b.getAttribute('aria-label') || b.title || '').trim()) bad.push('button:' + b.className.slice(0, 40)); });
        document.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(i => { const l = i.getAttribute('aria-label') || (i.id && document.querySelector(`label[for="${i.id}"]`)) || i.closest('label'); if (!l) bad.push('field:' + (i.placeholder || i.type)); });
        document.querySelectorAll('img:not([alt])').forEach(() => bad.push('img-no-alt'));
        return bad;
      });
      if (a11y.length) out.push(`[${vp.n}] a11y ${r}: ${[...new Set(a11y)].join(', ')}`);
      const txt = await p.locator('body').innerText();
      if (/Page not found|Something went wrong/.test(txt) && !r.includes('nope')) out.push(`[${vp.n}] BROKEN ${r}`);
      (await p.locator('a[href^="#/"]').evaluateAll(as => as.map(a => a.getAttribute('href')))).forEach(h => hrefs.add(h.slice(1)));
    }
    if (vp.n === 'desktop') {
      for (const h of hrefs) {
        await p.goto(B + '#' + h); await p.waitForTimeout(500);
        const t = await p.locator('body').innerText();
        if (/Page not found|not found/i.test(t.slice(0, 400)) ) out.push(`[link] dead link ${h}`);
      }
      out.push(`[link] checked ${hrefs.size} unique internal links`);
    }
    await p.context().close();
  }
  await browser.close();
  console.log(out.join('\n') || 'CLEAN');
})();
