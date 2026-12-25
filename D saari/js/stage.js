/* One clock for every scene. A scene is drawn only while it is on screen; the rest sleep. */
(function () {
  const scenes = [], idle = []; let last = 0, q = 1, slow = 0, n = 0;
  const $ = D.$ = (s, r) => (r || document).querySelector(s);
  D.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  D.el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  D.lerp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  D.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  D.ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  D.esc = s => s.replace(/&/g, '&amp;');
  D.pointer = { x: -9999, y: -9999, down: false, touch: false };
  addEventListener('pointermove', e => { D.pointer.x = e.clientX; D.pointer.y = e.clientY; D.pointer.touch = e.pointerType !== 'mouse'; }, { passive: true });
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') D.pointer.x = D.pointer.y = -9999; }, { passive: true });
  addEventListener('pointercancel', () => { D.pointer.x = D.pointer.y = -9999; }, { passive: true });
  /* pointer inside an element, or null */
  D.over = r => { const p = D.pointer, x = p.x - r.left, y = p.y - r.top; return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null; };
  /* give a canvas the right number of pixels; returns the pixels per css pixel */
  D.fit = (c, w, h, cap) => {
    w = w || c.clientWidth; h = h || c.clientHeight;
    let r = Math.min(devicePixelRatio || 1, 2); r = Math.min(r, Math.sqrt((cap || 1.7e6) / Math.max(1, w * h))) * q;
    const W = Math.max(2, Math.round(w * r)), H = Math.max(2, Math.round(h * r));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    return r;
  };
  const io = new IntersectionObserver(es => es.forEach(e => { const s = e.target._scene; s.on = e.isIntersecting; if (s.on) { wake(s); s.dirty = true; } if (s.show) s.show(s.on); }), { threshold: .02 });
  function wake(s) { if (!s.ready) { s.ready = true; if (s.init) s.init(); if (s.resize) s.resize(); } }
  D.stage = s => { s.dirty = true; s.el._scene = s; scenes.push(s); io.observe(s.el); idle.push(s); return s; };
  /* get the scenes further down ready while the page stands still */
  let lastScroll = 0; addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  D.warm = () => { const go = () => { if (performance.now() - lastScroll > 350) { const s = idle.shift(); if (!s) return; wake(s); } setTimeout(() => (window.requestIdleCallback || setTimeout)(go), 160); }; go(); };
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => scenes.forEach(s => { if (s.ready && s.resize) s.resize(); s.dirty = true; }), 140); });
  function tick(ms) {
    requestAnimationFrame(tick);
    const raw = (ms - last) / 1000; last = ms; const dt = Math.min(raw, .05), t = ms / 1000;
    let any = false;
    for (const s of scenes) if (s.on && s.ready && !D.paused) { if (D.calm && !s.dirty && !s.always) continue; any = true; s.dirty = false; s.draw(t, dt); }
    if (any && raw < .3) { n++; if (raw > .027) slow++; if (n > 50) { if (slow > 28 && q > .5) { q *= .82; } n = slow = 0; } }
  }
  D.start = () => requestAnimationFrame(ms => { last = ms; tick(ms); });
  /* sideways strokes move the section; up and down always scrolls the page */
  D.drag = (el, h) => {
    let id = null, x0, y0, lx, on, lt, v = 0;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,a,select,input')&&!h.buttons) return; id = e.pointerId; x0 = lx = e.clientX; y0 = e.clientY; on = false; v = 0; lt = e.timeStamp; });
    addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!on && Math.abs(e.clientX - x0) > 7) { on = true; el._dragged = true; h.start && h.start(); el.classList.add('dragging'); }
      if (on) { const d = e.clientX - lx; v = d / Math.max(1, e.timeStamp - lt) * 1000; h.move(d); } lx = e.clientX; lt = e.timeStamp; }, { passive: true });
    const end = e => { if (e.pointerId !== id) return; id = null; if (on) { h.end && h.end(e.timeStamp - lt > 90 ? 0 : v); setTimeout(() => { el._dragged = false; }, 30); } else if (e.type === 'pointerup' && h.tap) h.tap(e); el.classList.remove('dragging'); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (el._dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  };
  D.keys = (el, prev, next) => el.addEventListener('keydown', e => { if (e.target.matches('input,select')) return; if (e.key === 'ArrowLeft') { prev(); e.preventDefault(); } if (e.key === 'ArrowRight') { next(); e.preventDefault(); } });
  D.go = sel => { const e = $(sel); if (e) e.scrollIntoView({ behavior: D.calm ? 'auto' : 'smooth' }); };
})();
