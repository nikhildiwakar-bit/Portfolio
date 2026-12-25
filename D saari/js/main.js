/* Name, menu, ribbon and the opening */
(function () {
  const { $, $$, el, lerp, clamp, FONT } = D, B = D.brand;
  $$('[data-brand]').forEach(e => { e.textContent = e.classList.contains('logo') ? B.stitched : B.name; }); $('.logo').setAttribute('aria-label', B.name + ', back to top');
  $('.fl .small').textContent = `© ${B.year} ${B.name}. ${B.demo ? 'A demo shop: products and prices are samples, and nothing can be bought.' : ''}`;
  $('.fl form').onsubmit = e => { e.preventDefault(); e.target.reset(); D.toast('This is a demo, so your email was not sent anywhere'); };

  /* menu */
  const nav = $('#nav'), links = $$('nav a', nav), pill = $('.pill', nav), line = $('.line', nav), menu = $('#menu'), mb = $('#menuBtn'); let ly = 0, act = null;
  const slide = a => { if (!a) { pill.style.opacity = 0; } else { pill.style.opacity = 1; pill.style.width = a.offsetWidth + 'px'; pill.style.transform = `translateX(${a.offsetLeft}px)`; } links.forEach(l => l.classList.toggle('on', l === a)); };
  const secs = $$('main section, footer#foot');
  function onScroll() { const y = scrollY, m = innerHeight * .45; line.style.transform = `scaleX(${clamp(y / (document.documentElement.scrollHeight - innerHeight), 0, 1)})`; if (Math.abs(y - ly) > 6) { nav.classList.toggle('up', y > ly && y > 120 && menu.hidden); ly = y; }
    const s = secs.find(q => { const r = q.getBoundingClientRect(); return r.top <= m && r.bottom > m; }), a = links.find(l => s && l.hash === '#' + s.id) || null; if (a !== act) { act = a; slide(a); } }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => slide(act));
  links.forEach(a => a.addEventListener('pointerenter', () => slide(a))); $('nav', nav).addEventListener('pointerleave', () => slide(act)); nav.addEventListener('focusin', () => nav.classList.remove('up'));
  const tog = o => { menu.hidden = !o; mb.setAttribute('aria-expanded', o); }; mb.onclick = () => tog(menu.hidden); addEventListener('keydown', e => { if (e.key === 'Escape') tog(false); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented) return; e.preventDefault(); tog(false); D.go(a.hash); });

  /* ribbon: jelly on a laptop, a plain slide on a phone */
  (function () {
    const box = $('#ribbon'), cv = $('canvas', box), x = cv.getContext('2d'), txt = D.ribbon.join('   ✦   ') + '   ✦   '; $('.mq', box).innerHTML = `<span>${txt}</span><span>${txt}</span>`;
    if (D.calm) return; let strip, off = 0, n = 0, Y = [], V = [], px, k = 1;
    const make = () => { if (D.phone()) return; k = Math.min(devicePixelRatio, 2); const c = document.createElement('canvas'), g = c.getContext('2d'), f = `600 ${14 * k}px ${FONT}`; g.font = f; c.width = Math.ceil(g.measureText(txt).width); c.height = 34 * k; const h = c.getContext('2d'); const q = h.createLinearGradient(0, 0, 0, 34 * k); q.addColorStop(0, '#c31c38'); q.addColorStop(1, '#8a0e24'); h.fillStyle = q; h.fillRect(0, 0, c.width, c.height); h.fillStyle = G2; h.fillRect(0, 2 * k, c.width, k); h.fillRect(0, 31 * k, c.width, k); h.font = f; h.fillStyle = '#ffeccd'; h.textBaseline = 'middle'; h.fillText(txt, 0, 18 * k); strip = c; cv.width = innerWidth * k; cv.height = 54 * k; n = Math.ceil(innerWidth / 8) + 1; Y = new Float32Array(n); V = new Float32Array(n); }, G2 = '#e3b24f';
    make(); addEventListener('resize', make); document.fonts && document.fonts.ready.then(make);
    let last = 0; (function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(.04, (ms - last) / 1000 || 0); last = ms; if (!strip || D.phone() || document.hidden) return; off = (off + dt * 38 * k) % strip.width; const p = D.pointer, top = innerHeight - 54;
      if (p.y > top && px !== undefined) { const i = Math.round(p.x / 8), d = clamp(Math.abs(p.x - px) * .12 + .6, 0, 4); for (let j = -7; j <= 7; j++) if (i + j >= 0 && i + j < n) V[i + j] -= d * Math.exp(-j * j / 14) * 14; } px = p.x;
      for (let i = 0; i < n; i++) { const a = (Y[i - 1] || 0) + (Y[i + 1] || 0) - 2 * Y[i]; V[i] += (a * 260 - Y[i] * 70 - V[i] * 3.2) * dt; } for (let i = 0; i < n; i++) Y[i] = clamp(Y[i] + V[i] * dt, -13, 9);
      x.clearRect(0, 0, cv.width, cv.height); for (let i = 0; i < n; i++) { const y = (19 + Y[i] + Math.sin(i * .09 + ms * .0016) * 1.1) * k, w = 8 * k, s = (off + i * w) % strip.width; x.drawImage(strip, s, 0, Math.min(w, strip.width - s), strip.height, i * w, y, Math.min(w, strip.width - s) + .6, strip.height); if (strip.width - s < w) x.drawImage(strip, 0, 0, w, strip.height, i * w + strip.width - s, y, w, strip.height); } })(0);
  })();

  /* opening */
  const intro = $('#intro'), skip = $('#skipIntro'); let over = false;
  function end() { if (over) return; over = true; D.introOn = false; skip.remove(); intro.remove(); document.body.classList.remove('locked'); D.warm(); }
  function open() {
    $$('text', intro).forEach(t => { t.textContent = B.stitched; }); const yr = $('#year'), seen = (() => { try { const s = sessionStorage.saari; sessionStorage.saari = 1; return s; } catch (e) { return 0; } })();
    if (seen || scrollY > 50 || location.hash) return end();
    if (D.calm) { intro.classList.add('still'); return setTimeout(end, 900); }
    D.introOn = true; document.body.classList.add('locked'); intro.classList.add('go'); skip.onclick = end; const c = $('canvas', intro), x = c.getContext('2d'), W = innerWidth, H = innerHeight, t0 = performance.now(), s = { a: '#b0142c', b: '#6a0d34', c: '#4a0a24', m: 1 };
    const tex = document.createElement('canvas'), k = Math.min(1, 1600 / W); tex.width = W * k; tex.height = H * k; const g = tex.getContext('2d'); g.scale(k, k); g.font = `800 ${Math.min(W * .09, 90)}px ${FONT}`; g.textAlign = 'center'; for (let i = 0; i < 3; i++) g.fillText(B.stitched, W * (i * .5), H * .80);
    (function f() { if (over) return; requestAnimationFrame(f); const t = (performance.now() - t0) / 1000; yr.textContent = Math.round(lerpN(B.year - 60, B.year, clamp((t - 1.2) / .9, 0, 1)));
      if (t > 2.3) { const down = D.ease(clamp((t - 2.3) / .9, 0, 1)), out = D.ease(clamp((t - 3.7) / .9, 0, 1)); D.fit(c, W, H, 9e5); D.silk.draw(x, c.width, c.height, { s, t: t * 2.4, fold: 1.1, freq: 9, border: .13, tex }); c.style.transform = `translateY(${(-100 + down * 100 + out * 104).toFixed(2)}%)`; if (t > 3.2) intro.classList.add('fly'); if (t > 4.65) end(); } })();
    setTimeout(end, 8000);
  }
  const lerpN = (a, b, k) => a + (b - a) * (1 - Math.pow(1 - k, 3));
  const ready = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('800 60px "Anek Latin"'), document.fonts.load('600 16px "Anek Latin"')]), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  ready.catch(() => {}).then(() => { onScroll(); D.start(); open(); });
})();
