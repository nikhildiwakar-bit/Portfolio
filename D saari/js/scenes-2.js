/* Forever saree, the rack, silk in motion, bridal lamps, the loom, footer */
(function () {
  const { $, $$, el, lerp, clamp, ease, FONT } = D, G = '#e3b24f';

  /* ---------- 42 sarees on the rim of a very large wheel ---------- */
  (function () {
    const root = $('#sarees'), arc = $('.arc', root), fl = $('.filters', root), f = { kind: '', colour: '', price: '' }; let list = D.sarees, pos = 0, tgt = 0, W, H, cw, ch, queue = [];
    const PR = [['', 'Any price'], ['0-15000', 'Under ₹15,000'], ['15000-30000', '₹15,000 to ₹30,000'], ['30000-99999', 'Over ₹30,000']], inP = (s, p) => { if (!p) return true; const [a, b] = p.split('-'); return s.price >= a && s.price < b; };
    const match = q => D.sarees.filter(s => (!q.kind || s.kind === q.kind) && (!q.colour || s.colour === q.colour) && inP(s, q.price));
    const kinds = el('<div class="chips"></div>'), cols = el('<div class="cols"></div>'), sel = el(`<select aria-label="Price">${PR.map(p => `<option value="${p[0]}">${p[1]}</option>`).join('')}</select>`);
    ['', ...new Set(D.sarees.map(s => s.kind))].forEach(k => { const b = el(`<button data-v="${k}">${k || 'All'}</button>`); b.onclick = () => { f.kind = k; apply(); }; kinds.append(b); });
    Object.entries(D.colours).forEach(([n, c]) => { const b = el(`<button data-v="${n}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`); b.onclick = () => { f.colour = f.colour === n ? '' : n; apply(); }; cols.append(b); });
    $('.head', root).append($('.arrows', root)); sel.onchange = () => { f.price = sel.value; apply(); }; fl.prepend(kinds, cols, sel);
    const cards = new Map(D.sarees.map((s, i) => { const c = el(`<article class="card" style="--a:${s.a};--b:${s.b};--c:${s.c}"><div class="bgc"></div><svg class="halo" viewBox="-50 -50 100 100"><g>${Array.from({ length: 20 }, (_, k) => `<ellipse cx="0" cy="-37" rx="4" ry="9" transform="rotate(${k * 18})"/>`).join('')}<circle r="26"/><circle r="47"/></g></svg><canvas></canvas><button class="heart" data-wish="${s.id}" aria-pressed="false" aria-label="Save ${D.esc(s.name)}">♥</button><div class="tx"><b>${D.esc(s.name)}</b><small>${s.kind}</small><span>${D.rupee(s.price)}</span><button class="plus" aria-label="Add ${D.esc(s.name)} to bag">+</button></div></article>`);
      $('.heart', c).onclick = () => D.wish(s); $('.plus', c).onclick = () => D.addSaree(s); c.addEventListener('click', e => { if (!e.target.closest('button')) { const d = off(list.indexOf(s)); tgt = Math.round(pos + d); } }); arc.append(c); return [s, { c, i, drawn: 0 }]; }));
    const off = i => { const n = list.length; let d = i - pos; if (n > 6) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; } return d; };
    function apply() {
      list = match(f); pos = tgt = list.length > 6 ? 0 : (list.length - 1) / 2; if (list.length <= 6) tgt = pos = Math.floor(pos);
      $$('button', kinds).forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === f.kind); b.disabled = !match({ ...f, kind: b.dataset.v }).length; });
      $$('button', cols).forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === f.colour); b.disabled = !match({ ...f, colour: b.dataset.v }).length; });
      [...sel.options].forEach(o => { o.disabled = !match({ ...f, price: o.value }).length; });
      $('.n', root).textContent = `${list.length} ${list.length === 1 ? 'saree' : 'sarees'} in the row`; cards.forEach((v, s) => { if (!list.includes(s)) v.c.style.display = 'none'; }); sc.dirty = true;
    }
    const step = d => { tgt = Math.round(tgt) + d; if (list.length <= 6) tgt = clamp(tgt, 0, list.length - 1); };
    const ar = $$('.arrows button', root); ar[0].onclick = () => step(-1); ar[1].onclick = () => step(1); D.keys(root, () => step(-1), () => step(1));
    D.drag(arc, { move(d) { pos = tgt = pos - d / (cw * 1.12); }, end(v) { tgt = Math.round(pos - v / 1100); if (list.length <= 6) tgt = clamp(tgt, 0, list.length - 1); } });
    const sc = D.stage({
      el: root, always: true, init() { apply(); },
      resize() { W = arc.clientWidth; H = arc.clientHeight; ch = Math.min(H * .72, W * (D.phone() ? .92 : .33)); cw = ch * .64; arc.style.setProperty('--cw', cw + 'px'); arc.style.setProperty('--ch', ch + 'px'); cards.forEach(v => { v.drawn = 0; }); },
      draw(t, dt) {
        pos = D.calm ? tgt : lerp(pos, tgt, 5, dt); const R = W * (D.phone() ? 2.2 : 1.5), st = cw * 1.12 / R, vis = W / 2 / (cw * 1.12) + 1; let made = 0;
        list.map((s, i) => [s, off(i)]).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1])).forEach(([s, d]) => {
          const v = cards.get(s); if (Math.abs(d) > vis) { v.c.style.display = 'none'; return; } v.c.style.display = '';
          if (!v.drawn && made < 1) { made++; v.drawn = 1; const h = ch * 1.16 * Math.min(devicePixelRatio, 1.6), g = D.figure(h, { s, skin: v.i % 4, hair: v.i % 3 === 1 ? 1 : 0, flip: v.i % 2, long: v.i % 4 === 0 }), c = $('canvas', v.c); c.width = g.width; c.height = g.height; c.getContext('2d').drawImage(g, 0, 0); v.c.classList.add('ready'); }
          const a = d * st, k = 1 - Math.min(.16, Math.abs(d) * .05); v.c.style.transform = `translate(${(W / 2 + Math.sin(a) * R - cw / 2).toFixed(1)}px,${(R * (1 - Math.cos(a))).toFixed(1)}px) rotate(${(a * 57.3).toFixed(2)}deg) scale(${k.toFixed(3)})`; v.c.style.zIndex = 50 - Math.round(Math.abs(d) * 4); v.c.classList.toggle('mid', Math.abs(d) < .5);
        });
        if (D.calm && made) sc.dirty = true;
      }
    });
  })();

  /* ---------- the rack: flat pieces on a bending chain ---------- */
  const garment = D.garment = function (it, h, back) {
    const s = it.s, w = h * .62, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), k = h / 200; x.scale(k, k); const P = d => new Path2D(d); x.lineJoin = x.lineCap = 'round';
    const cl = (p, o, bx, by, bw, bh) => { x.save(); x.clip(p); x.drawImage(D.silk.piece(bw * k, bh * k, o), bx, by, bw, bh); x.restore(); };
    const sh = p => { const g = x.createLinearGradient(20, 0, 104, 0); [[0, .45], [.2, 0], [.75, .05], [1, .45]].forEach(([q, a]) => g.addColorStop(q, `rgba(20,0,5,${a})`)); x.fillStyle = g; x.fill(p); };
    x.strokeStyle = '#a9a19a'; x.lineWidth = 1.7; x.stroke(P('M62 26 V19 C62 14 69 15 69 9.500 C69 3 58.500 2.500 58 9'));
    const wood = P('M62 23 C70 25 96 34 104 40 C107 43 104 46 100 45 C88 40 74 35 62 34 C50 35 36 40 24 45 C20 46 17 43 20 40 C28 34 54 25 62 23 Z'), g = x.createLinearGradient(0, 22, 0, 46); g.addColorStop(0, '#c98f55'); g.addColorStop(1, '#7a4a22'); x.fillStyle = g; x.fill(wood);
    if (it.type === 'Blouse') {
      const b = back ? 'M40 34 C44 60 52 76 62 77 C72 76 80 60 84 34' : 'M44 33 C47 50 54 58 62 58.500 C70 58 77 50 80 33';
      const p = P(b.replace('M', 'M') + ' C92 35 100 40 103 45 L116 76 L98 84 L93 73 L94 122 C74 128 50 128 30 122 L31 73 L26 84 L8 76 L21 45 C24 40 32 35 ' + (back ? '40 34' : '44 33') + ' Z');
      if (back) { const i = P('M40 34 L84 34 L80 70 L44 70 Z'); x.fillStyle = s.c; x.globalAlpha = .55; x.fill(i); x.globalAlpha = 1; }
      cl(p, { s, freq: 10, fold: .45, scale: 1.3, seed: 3 }, 4, 28, 116, 100); sh(p); x.strokeStyle = G; x.lineWidth = 2; x.stroke(P(b)); x.lineWidth = 3; x.stroke(P('M9 75 L25.500 82.500 M115 75 L98.500 82.500 M30.500 121 C50 127 74 127 93.500 121'));
      x.strokeStyle = 'rgba(20,0,5,.35)'; x.lineWidth = .9; x.stroke(P('M31 73 L30 60 M93 73 L94 60 M46 122 C45 104 47 92 52 84 M78 122 C79 104 77 92 72 84'));
      if (back) { x.strokeStyle = G; x.lineWidth = 1.2; x.stroke(P('M42 44 C54 50 70 50 82 44 M62 48 C60 60 58 66 55 72 M62 48 C64 60 67 66 69 73')); [[55, 74], [69, 75]].forEach(q => { x.fillStyle = G; x.beginPath(); x.arc(q[0], q[1], 2.4, 0, 7); x.fill(); }); }
      else { x.fillStyle = G;[70, 82, 94, 106].forEach(y => { x.beginPath(); x.arc(62, y, 1.1, 0, 7); x.fill(); }); }
    } else {
      const d = it.type === 'Dupatta', a = d ? 40 : 26, b = d ? 84 : 98, e = d ? 186 : 176, mid = d ? 0 : 1;
      if (mid) { const q = P(`M${b - 26} 37 C${b - 10} 38 ${b + 2} 42 ${b + 2} 46 L${b + 4} 192 C${b - 10} 196 ${b - 20} 193 ${b - 30} 191 Z`); cl(q, { s, freq: 20, fold: .8, scale: 1.4, border: .16, seed: 7 }, b - 32, 34, 40, 162); sh(q); }
      const p = P(`M${a} 45 C${a + 12} 39 ${62 - 8} 34 62 33.500 C${62 + 8} 34 ${b - 12} 39 ${b} 45 C${b + 1} 90 ${b - 2} 130 ${b + 1} ${e} C${b - 12} ${e + 5} ${a + 14} ${e - 3} ${a - 1} ${e + 2} C${a + 2} 130 ${a - 1} 90 ${a} 45 Z`);
      cl(p, { s: back ? { ...s, a: s.b, b: s.a } : s, freq: d ? 22 : 15, fold: .7, scale: 1.55, border: .19, seed: back ? 9 : 1 }, 18, 32, 90, e - 26); sh(p);
      for (let i = 0; i < (d ? 11 : 18); i++) { x.strokeStyle = G; x.lineWidth = .8; const q = a + 2 + i * 4; x.beginPath(); x.moveTo(q, e + 1); x.lineTo(q + (i % 2 ? .7 : -.7), e + 8); x.stroke(); }
    }
    return c;
  };
  (function () {
    const root = $('#rack'), cv = $('canvas', root), x = cv.getContext('2d'), chips = $('.chips', root); let type = '', L = [], cam = 0, vel = 0, W, H, gh, sp, px = null, sel = -1, top0, queue = [];
    ['', 'Saree', 'Blouse', 'Dupatta'].forEach(k => { const n = D.rack.filter(i => !k || i.type === k).length, b = el(`<button aria-pressed="${!k}">${k ? k + 's' : 'Everything'} <small>${n}</small></button>`); b.onclick = () => { type = k; $$('button', chips).forEach(q => q.setAttribute('aria-pressed', q === b)); fill(); }; chips.append(b); });
    const imgs = new Map();
    function fill() { L = D.rack.filter(i => !type || i.type === type).map((it, i) => ({ it, a: .22 + Math.random() * .1, v: 0, b: 0, bv: 0, x: W + i * 30, push: 0 })); sel = -1; const tot = L.length * sp; cam = tot > W ? 0 : (tot - W) / 2; sc.dirty = true; }
    const tot = () => L.length * sp, X = i => { if (tot() <= W + sp) return i * sp + sp / 2 - cam; const n = tot(); let q = (i * sp + sp / 2 - cam) % n; if (q < -sp * 1.2) q += n; if (q > n - sp * 1.2) q -= n; return q; };
    D.drag(cv, { move(d) { if (tot() > W + sp) cam -= d; L.forEach(g => { g.v += d * .012; }); }, end(v) { vel = tot() > W + sp ? -v : 0; }, tap(e) { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; if (my < top0 - 10 || my > top0 + gh) return; let b = -1, bd = sp * .6; L.forEach((g, i) => { const d = Math.abs(X(i) + g.push + g.a * (my - top0) - mx); if (d < bd) { bd = d; b = i; } }); if (b >= 0) open(L[b].it); } });
    cv.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { sel = (sel + d + L.length) % L.length; L[sel].v += d * 1.4; if (tot() > W + sp) cam = sel * sp + sp / 2 - W / 2; e.preventDefault(); } if (e.key === 'Enter' && sel >= 0) open(L[sel].it); });
    const sc = D.stage({
      el: root, always: true,
      resize() { W = cv.clientWidth; H = cv.clientHeight; top0 = 26; gh = Math.min(H - 30, 620); sp = Math.max(gh * .235, W / 15); imgs.clear(); queue = [...D.rack]; if (!L.length) fill(); },
      draw(t, dt) {
        const r = D.fit(cv, W, H, 1.6e6); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H);
        for (let i = 0; i < 2 && queue.length; i++) { const it = queue.shift(); imgs.set(it.id, garment(it, gh * Math.min(devicePixelRatio, 1.5))); }
        if (D.calm && queue.length) sc.dirty = true;
        cam += vel * dt; vel *= Math.exp(-3.2 * dt);
        const o = D.over(cv.getBoundingClientRect()), pv = o && px !== null ? clamp((o.x - px) / dt, -2600, 2600) : 0; px = o ? o.x : null;
        /* rail */
        const g = x.createLinearGradient(0, 14, 0, 26); g.addColorStop(0, '#f0cf8a'); g.addColorStop(.5, '#b8862f'); g.addColorStop(1, '#6d4a14'); x.fillStyle = g; x.fillRect(0, 15, W, 9);
        L.forEach((q, i) => {
          const tx = X(i); if (Math.abs(q.x - tx) > W) q.x = q.x > W * .9 && !q.seen ? q.x : tx; q.seen = 1; const ox = q.x; q.x = D.calm ? tx : lerp(q.x, tx, 6, dt); const mv = (q.x - ox) / dt;
          let f = -46 * q.a - 2.1 * q.v - clamp(mv, -900, 900) * .0045;
          if (o) { const d = o.x - (q.x + q.a * (o.y - top0)), near = Math.exp(-(d * d) / (sp * sp * .7)); f += near * pv * .017; q.push = lerp(q.push, -Math.sign(d || 1) * near * sp * .10, 6, dt); } else q.push = lerp(q.push, 0, 4, dt);
          for (const j of [i - 1, i + 1]) if (L[j]) f += (L[j].a - q.a) * 7;
          if (D.calm) { q.a = q.b = 0; } else { q.v += f * dt; q.a = clamp(q.a + q.v * dt, -.6, .6); q.bv += ((q.a - q.b) * 60 - q.bv * 5) * dt; q.b += q.bv * dt; }
        });
        L.map((q, i) => [q, i]).filter(([q]) => q.x > -gh * .4 && q.x < W + gh * .4).forEach(([q, i]) => {
          const im = imgs.get(q.it.id); if (!im) return; const w = gh * .62, n = D.calm ? 1 : 44, sh = im.height / n, dh = gh / n, cx = q.x + q.push, lag = q.b - q.a, tw = Math.cos(q.a * 1.5);
          for (let j = 0; j < n; j++) { const y = j * dh, u = y / gh, dx = q.a * y * .9 + lag * y * u * .9; x.drawImage(im, 0, j * sh, im.width, sh, cx - w / 2 * tw + dx, top0 - gh * .045 + y - Math.abs(q.a) * u * 14, w * tw, dh + .8); }
          if (i === sel && document.activeElement === cv) { x.fillStyle = '#a3122a'; x.beginPath(); x.arc(cx, 8, 5, 0, 7); x.fill(); }
        });
      }
    });
    /* taken off the rail */
    const dlg = $('#item'), pc = $('.pic canvas', dlg), tabs = $$('.tabs button', dlg); let it, size;
    const face = b => { const g = garment(it, Math.min(1300, innerHeight * .8 * Math.min(devicePixelRatio, 2)), b); pc.width = g.width; pc.height = g.height; pc.getContext('2d').drawImage(g, 0, 0); pc.classList.remove('turn'); void pc.offsetWidth; pc.classList.add('turn'); tabs.forEach((q, i) => q.setAttribute('aria-pressed', !!i === b)); };
    tabs[0].onclick = () => face(false); tabs[1].onclick = () => face(true);
    function open(i) { it = i; $('small', dlg).textContent = i.type === 'Saree' ? i.s.kind + ' saree' : i.type; $('h2', dlg).textContent = i.name; $('.price', dlg).textContent = D.rupee(i.price); const z = $('.sizes', dlg); z.innerHTML = ''; const S = i.type === 'Blouse' ? ['32', '34', '36', '38', '40', '42'] : i.type === 'Saree' ? ['5.5 m', '5.5 m + blouse piece'] : ['2.5 m'];
      size = S[0]; S.forEach(q => { const b = el(`<button aria-pressed="${q === size}">${q}</button>`); b.onclick = () => { size = q; $$('button', z).forEach(k => k.setAttribute('aria-pressed', k === b)); }; z.append(b); }); face(false); dlg.showModal(); }
    $('.tx .btn', dlg).onclick = () => { if (it.type === 'Saree') D.add(it.s.id + size, it.name, it.price, it.s, size); else D.add(it.id + size, it.name, it.price, it.s, (it.type === 'Blouse' ? 'Size ' : '') + size); dlg.close(); };
    D.openItem = open;
  })();

  /* ---------- silk in motion: five live pieces of cloth ---------- */
  (function () {
    const root = $('#motion'), box = $('.strip', root), F = D.films, N = F.length; let pos = 0, tgt = 0, nextAt = 0, held = false, W, H, turn = 0;
    const how = (i, t, as) => [
      { fold: 1.15, freq: 9, border: .16, scale: 1.2, ptr: [as * .5, 1.15 - (t * .35 % 1.6), 1] }, { fold: 1.5, freq: 7, scale: 1.1, border: .12, rot: .25 * Math.sin(t * .5), ptr: [(t * .4 % 1.6) - .3, .55, .9] },
      { fold: 1.3, freq: 6, scale: 1.3, rot: .5, ptr: [as * (.5 + .4 * Math.sin(t * .7)), .5 + .3 * Math.cos(t * .5), .9] }, { fold: 1, freq: 10, scale: 1.2, border: .22, light: 1.1 + .2 * Math.sin(t * .8), ptr: [as * .5 + .3 * Math.sin(t * .5), .4, .8] },
      { fold: .8, freq: 7, scale: 1.4, s2: F[4].s, split: as + .4 - (t * .16 % 1) * (as + .8) }][i];
    const paint = (c, i, t, cap) => { D.fit(c, 0, 0, cap); D.silk.draw(c.getContext('2d'), c.width, c.height, { s: F[i].s, t: t * 1.7, ...how(i, t, c.width / c.height) }); };
    const off = i => { let d = (((i - pos) % N) + N) % N; if (d > N / 2) d -= N; return d; };
    const C = F.map((f, i) => { const e = el(`<button class="film"><canvas></canvas><span><b>${f.name}</b><small>${D.esc(f.s.name)}</small></span></button>`); box.append(e); e.onclick = () => { const d = Math.round(off(i)); if (d) { tgt = Math.round(tgt) + d; nextAt = performance.now() / 1000 + 6; } else play(i); }; return { e, c: $('canvas', e) }; });
    D.keys(root, () => { tgt = Math.round(tgt) - 1; }, () => { tgt = Math.round(tgt) + 1; });
    D.drag(box, { buttons: true, start() { held = true; }, move(d) { pos = tgt = pos - d / (H * .52); }, end(v) { held = false; tgt = Math.round(pos - v / 1500); nextAt = performance.now() / 1000 + 5; } });
    D.stage({
      el: root, resize() { W = box.clientWidth; H = box.clientHeight; },
      draw(t, dt) {
        if (!nextAt) nextAt = t + 4; if (!held && t > nextAt && !D.calm) { tgt = Math.round(tgt) + 1; nextAt = t + 4; } pos = D.calm ? tgt : lerp(pos, tgt, 4, dt); turn++;
        C.forEach(({ e, c }, i) => { const d = off(i), a = Math.abs(d), k = 1 - Math.min(.42, a * .2), w = H * .5625, x = W / 2 + Math.sign(d) * w * (.98 * a - .10 * a * a) - w / 2; e.style.width = w + 'px'; e.style.transform = `translate(${x.toFixed(1)}px,0) scale(${k.toFixed(3)})`; e.style.zIndex = 9 - Math.round(a * 2); e.style.opacity = clamp(3 - a, 0, 1); e.classList.toggle('mid', a < .5); if (!story.open && (a < .5 || turn % 5 === i || !e._p)) { paint(c, i, t, a < .5 ? 6e5 : 2e5); e._p = 1; } });
      }
    });
    /* full screen, works like stories */
    const story = $('#story'), sc = $('canvas', story), bars = $('.bars', story); let si = 0, prog = 0, hold = false, raf, sy, st, sx, lastT, DUR = 7;
    F.forEach(() => bars.append(el('<i><b></b></i>')));
    const set = i => { si = (i + N) % N; prog = 0; $('h2', story).textContent = F[si].name; $('p', story).textContent = F[si].text; $('.btn', story).onclick = () => D.addSaree(F[si].s); };
    function loop(ms) { raf = requestAnimationFrame(loop); const t = ms / 1000, dt = Math.min(.05, t - (lastT || t)); lastT = t; if (hold) return; if (!D.calm) prog += dt / DUR; if (prog >= 1) set(si + 1); paint(sc, si, D.calm ? si * 3 : t, 1.6e6); [...bars.children].forEach((b, i) => { b.firstChild.style.transform = `scaleX(${i < si ? 1 : i > si ? 0 : prog})`; }); }
    function play(i) { set(i); story.showModal(); lastT = 0; raf = requestAnimationFrame(loop); }
    story.addEventListener('close', () => { cancelAnimationFrame(raf); hold = false; story.style.transform = ''; });
    sc.style.touchAction = 'none';
    sc.addEventListener('pointerdown', e => { hold = true; st = e.timeStamp; sx = e.clientX; sy = e.clientY; sc.setPointerCapture(e.pointerId); });
    sc.addEventListener('pointermove', e => { if (hold && e.clientY - sy > 6) story.style.transform = `translateY(${e.clientY - sy}px)`; });
    sc.addEventListener('pointerup', e => { hold = false; story.style.transform = ''; if (e.clientY - sy > 110) return story.close(); if (e.timeStamp - st < 280) set(si + (e.clientX < innerWidth / 2 ? -1 : 1)); });
    sc.addEventListener('pointercancel', () => { hold = false; story.style.transform = ''; });
    story.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') set(si - 1); if (e.key === 'ArrowRight') set(si + 1); if (e.key === ' ' && e.target === story) hold = !hold; });
  })();

  /* ---------- bridal: one flame, seven lamps ---------- */
  (function () {
    const root = $('#bridal'), cv = $('.bg', root), x = cv.getContext('2d'), box = $('.lamps', root), B = D.brides, N = 7; let W, H, bay, ww, world, dark = document.createElement('canvas'), cam = 0, camT = 0, fx = 0, fy = 0, fl = 0, last = -1, r = 1;
    const L = B.map((s, i) => { const b = el(`<button aria-label="Light lamp ${i + 1}: ${D.esc(s.name)}" aria-pressed="false"></button>`); b.onclick = () => light(i); b.addEventListener('focus', () => { if (D.phone()) camT = aim(i); }); box.append(b); $('.count', root).append(el('<i></i>')); return { b, on: 0, k: 0 }; });
    const petals = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random(), p: Math.random() * 6 })), aim = i => clamp((i + .5) * bay - W / 2, 0, Math.max(0, ww - W));
    function light(i) { L[i].on = 1; L[i].b.setAttribute('aria-pressed', true); $('.count', root).children[i].classList.add('on'); last = i; const s = B[i], n = L.filter(l => l.on).length; $('.cap h3', root).textContent = s.name; $('.cap p', root).textContent = `${s.kind} bridal silk, ${D.rupee(s.price)}. ${n} of 7 lamps lit.`; const b = $('.cap .btn', root); b.hidden = false; b.onclick = () => D.addSaree(s); if (D.phone()) camT = aim(i); sc.dirty = true; }
    D.drag(root, { move(d) { cam = camT = clamp(cam - d, 0, Math.max(0, ww - W)); }, end(v) { camT = clamp(cam - v * .25, 0, Math.max(0, ww - W)); } });
    function build() {
      const q = Math.min(devicePixelRatio, 1.5, Math.sqrt(5e6 / (ww * H))); world = document.createElement('canvas'); world.width = ww * q; world.height = H * q; const c = world.getContext('2d'); c.scale(q, q);
      const fy = H * .765, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6d4a34'); g.addColorStop(.8, '#9a6c48'); g.addColorStop(.801, '#7a5238'); g.addColorStop(1, '#4a2e20'); c.fillStyle = g; c.fillRect(0, 0, ww, H);
      /* stone courses */
      for (let y = 0, k = 0; y < fy; y += H * .055, k++) for (let a = -(k % 2) * 45; a < ww; a += 90) { c.fillStyle = `rgba(${Math.random() > .5 ? '255,220,180' : '30,10,0'},${Math.random() * .09})`; c.fillRect(a + 1, y + 1, 88, H * .055 - 2); c.strokeStyle = 'rgba(30,10,0,.22)'; c.lineWidth = 1; c.strokeRect(a, y, 90, H * .055); }
      for (let a = -8; a < 22; a++) { c.strokeStyle = 'rgba(30,10,0,.3)'; c.beginPath(); c.moveTo(ww / 2 + (a - 7) * ww * .07, fy); c.lineTo(ww / 2 + (a - 7) * ww * .16, H); c.stroke(); }
      const top = H * .27, fh = fy - top - H * .035;
      B.forEach((s, i) => {
        const m = (i + .5) * bay, w = bay * .84; c.save(); c.translate(m, 0);
        const arch = new Path2D(`M${-w / 2} ${fy} V${top + w * .42} C${-w / 2} ${top + w * .1} ${-w * .18} ${top + w * .04} 0 ${top - w * .14} C${w * .18} ${top + w * .04} ${w / 2} ${top + w * .1} ${w / 2} ${top + w * .42} V${fy} Z`);
        c.lineWidth = bay * .05; c.strokeStyle = '#b98a5c'; c.stroke(arch); c.lineWidth = 2; c.strokeStyle = '#5a3820'; c.stroke(arch); const k = c.createLinearGradient(0, top, 0, fy); k.addColorStop(0, '#7a2433'); k.addColorStop(1, '#a24a3a'); c.fillStyle = k; c.fill(arch);
        /* pillar */
        for (const sx of [-1, 1]) { const px = sx * bay / 2, pw = bay * .10, pg = c.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0); pg.addColorStop(0, '#6a4630'); pg.addColorStop(.45, '#c9986a'); pg.addColorStop(1, '#5a3824'); c.fillStyle = pg; c.fillRect(px - pw / 2, 0, pw, fy + 6); for (const y of [.2, .24, .74, .78]) c.fillRect(px - pw * .75, H * y, pw * 1.5, H * .022); }
        const f = D.figure(fh * q, { s, bride: 1, skin: [1, 0, 2, 3, 0, 1, 2][i], hair: i % 2, flip: i % 2 }); c.drawImage(f, -fh * .22, fy - fh + H * .015, fh * .44, fh);
        /* marigold garland over the arch */
        const ps = []; for (let a = 0; a <= 1; a += .018) { const u = a * 2 - 1; ps.push([u * w * .5, top + w * .42 - (1 - Math.pow(Math.abs(u), 2.3)) * w * .50]); } for (const sx of [-1, 1]) for (let y = 0; y < fh * .32; y += w * .032) ps.push([sx * w * .5, top + w * .42 + y]);
        ps.forEach(([a, b], j) => { const R = w * .034; for (let z = 0; z < 3; z++) { c.fillStyle = j % 6 === 5 ? ['#b8c86a', '#dbe6a0', '#f4f7dc'][z] : (j % 2 ? ['#c4560c', '#f0851a', '#ffb03a'] : ['#c98a0c', '#f2b51e', '#ffd95a'])[z]; c.beginPath(); c.arc(a + (Math.random() - .5) * 2 - z * R * .15, b + (Math.random() - .5) * 2 - z * R * .2, R * (1 - z * .3), 0, 7); c.fill(); } });
        /* brass lamp on its stand */
        const lx = lampX(), ly = lampY(), u = H * .001 * 1.1; c.translate(lx, ly); const lg = c.createLinearGradient(-22 * u, 0, 22 * u, 0);['#6a4210', '#f3cf74', '#b8862f', '#5a360c'].forEach((v, z) => lg.addColorStop(z / 3, v)); c.fillStyle = lg;
        c.fill(new Path2D(`M${-26 * u} 0 C${-20 * u} ${16 * u} ${20 * u} ${16 * u} ${26 * u} 0 Z`)); c.fillRect(-4 * u, 10 * u, 8 * u, 84 * u); for (const y of [22, 44, 66]) c.fillRect(-8 * u, y * u, 16 * u, 6 * u); c.fill(new Path2D(`M${-10 * u} ${90 * u} L${10 * u} ${90 * u} L${28 * u} ${106 * u} L${-28 * u} ${106 * u} Z`)); c.restore();
      });
    }
    const lampX = () => bay * .30, lampY = () => H * .725;
    const flame = (a, b, s, t, k) => { x.save(); x.translate(a, b); x.scale(s, s * (1 + .1 * Math.sin(t * 13 + a))); x.globalCompositeOperation = 'lighter'; x.globalAlpha = k; [['#ff7a1a', 1], ['#ffc04a', .68], ['#fff3c4', .36]].forEach(([c, z]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-9 * z, -4 * z, -7 * z, -16 * z, Math.sin(t * 7 + a) * 2, -30 * z); x.bezierCurveTo(7 * z, -16 * z, 9 * z, -4 * z, 0, 0); x.fill(); }); x.restore(); };
    const glow = (c, a, b, rad, col, al, mid = .5) => { const g = c.createRadialGradient(a, b, 0, a, b, rad); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(.5, `rgba(${col},${al * mid})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(a - rad, b - rad, rad * 2, rad * 2); };
    const sc = D.stage({
      el: root, always: true,
      resize() { W = root.clientWidth; H = root.clientHeight; bay = D.phone() ? Math.min(W * .72, H * .34) : W / N; ww = bay * N; build(); fx = W * .5; fy = H * .5; cam = camT = clamp(cam, 0, Math.max(0, ww - W)); },
      draw(t, dt) {
        r = D.fit(cv, W, H, 1.6e6); x.setTransform(r, 0, 0, r, 0, 0); cam = lerp(cam, camT, 5, dt);
        const q = world.width / ww; x.drawImage(world, cam * q, 0, W * q, world.height, 0, 0, W, H);
        const o = D.over(root.getBoundingClientRect()); if (o) { fx = lerp(fx, o.x, 14, dt); fy = lerp(fy, o.y, 14, dt); } else if (!D.calm) { fx = lerp(fx, W * (.5 + .3 * Math.sin(t * .4)), 1.5, dt); fy = lerp(fy, H * (.55 + .08 * Math.sin(t * .9)), 1.5, dt); } fl = 1 + .05 * Math.sin(t * 11) + .04 * Math.sin(t * 17.3);
        const dw = Math.round(W / 3), dh = Math.round(H / 3); if (dark.width !== dw || dark.height !== dh) { dark.width = dw; dark.height = dh; } const c = dark.getContext('2d'); c.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(9,4,8,.955)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'destination-out';
        glow(c, fx, fy, H * .27 * fl, '0,0,0', .85);
        L.forEach((l, i) => { l.k = D.calm ? l.on : lerp(l.k, l.on, 1.6, dt); const a = (i + .5) * bay + lampX() - cam, b = lampY(); l.b.style.transform = `translate(${a - 32}px,${b - 46}px)`; if (!l.on && o && !D.pointer.touch && Math.hypot(o.x - a, o.y - b) < 34) light(i); if (l.k > .01) { glow(c, a - bay * .24, H * .50, bay * (D.phone() ? 1.3 : .98) * l.k * (.97 + .03 * fl), '0,0,0', 1, .86); glow(c, a, b, bay * .7 * l.k, '0,0,0', .8); } });
        x.drawImage(dark, 0, 0, W, H); x.globalCompositeOperation = 'lighter'; glow(x, fx, fy, H * .22 * fl, '255,140,50', .22); L.forEach((l, i) => { if (l.k > .01) glow(x, (i + .5) * bay + lampX() - cam, lampY() - 10, bay * .55 * fl, '255,150,60', .30 * l.k); }); x.globalCompositeOperation = 'source-over';
        L.forEach((l, i) => { if (l.k > .02) flame((i + .5) * bay + lampX() - cam, lampY() + 2, H / 900 * 1.15 * l.k, t + i, 1); }); flame(fx, fy + 12, H / 900, t, .95);
        const lit = L.reduce((s, l) => s + l.k, 0) / 7; petals.forEach(p => { p.y += dt * .035 * p.s; if (p.y > 1.05) p.y = -.05; x.save(); x.translate((p.x + Math.sin(t * .5 + p.p) * .02) * W, p.y * H); x.rotate(t * .6 + p.p); x.fillStyle = `rgba(240,140,50,${.10 + lit * .6})`; x.beginPath(); x.ellipse(0, 0, 5 * p.s, 2.6 * p.s * Math.abs(Math.sin(t + p.p)) + 1, 0, 0, 7); x.fill(); x.restore(); });
      }
    });
  })();

  /* ---------- the loom: every row remembers its silk ---------- */
  (function () {
    const root = $('#loom'), cv = $('.bg', root), x = cv.getContext('2d'), slots = $('.slots', root), silks = $('.silks', root), done = $('.done', root), NAME = ['Border', 'Body', 'Pallu'], NEED = 46; let W, H, rows, picks, want, sh = 0, sv = 1, ox = null, back, img = new Map();
    NAME.forEach(n => slots.append(el(`<span><i></i>${n}</span>`)));
    D.loomSilks.forEach(s => { const b = el(`<button style="--a:${s.a};--b:${s.b};--c:${s.c}" aria-label="${D.esc(s.name)}" title="${D.esc(s.name)}"></button>`); b.onclick = () => pick(s, b); silks.append(b); });
    function tell() { $('.step', root).textContent = picks.length < 3 ? ['Pick the silk for your border.', 'Now the body. Move across the loom to weave faster.', 'Last one: the pallu.'][picks.length] : 'Weaving the last rows...'; [...slots.children].forEach((e, i) => { e.classList.toggle('on', i === picks.length); e.firstChild.style.background = picks[i] ? `linear-gradient(120deg,${picks[i].a},${picks[i].b})` : ''; }); }
    function reset() { rows = []; for (let i = 0; i < 150; i++) rows.push({ s: null }); picks = []; want = 0; done.hidden = true; root.classList.remove('fin'); $$('button', silks).forEach(b => b.setAttribute('aria-pressed', false)); tell(); }
    function pick(s, b) { if (picks.length >= 3) return; picks.push(s); want += NEED; b.setAttribute('aria-pressed', true); tell(); }
    function finish() {
      const [a, b, c] = picks, sum = a.price + b.price + c.price, f = D.figure(Math.min(1400, H * .8 * Math.min(devicePixelRatio, 2)), { s: b, border: { ...a, c: a.a }, pallu: c, blouse: { ...a, m: 5 }, skin: 1, hair: 0 }), k = $('canvas', done); k.width = f.width; k.height = f.height; k.getContext('2d').drawImage(f, 0, 0);
      $('.names', done).textContent = `Border in ${a.name}, body in ${b.name}, pallu in ${c.name}.`; $('.price', done).innerHTML = `${D.rupee(sum * .9)} <s>${D.rupee(sum)}</s>`; const [add, again] = $$('.btn', done); add.onclick = () => D.add('w' + a.id + b.id + c.id, 'Your woven saree', sum * .9, { ...b, c: a.a, _th: null }, 'Three silks, 10% less'); again.onclick = reset; done.hidden = false; root.classList.add('fin');
    }
    const silk = s => { let i = img.get(s); if (!i) { i = s ? D.silk.piece(760, 460, { s, fold: .28, freq: 10, scale: 1.5 }) : D.silk.piece(760, 460, { s: { a: '#d9c8a8', b: '#c4ae88', c: '#c4ae88', m: 0 }, fold: .2, freq: 9 }); img.set(s, i); } return i; };
    const sc = D.stage({
      el: root, always: true, init: reset,
      resize() {
        W = root.clientWidth; H = root.clientHeight; const q = Math.min(devicePixelRatio, 1.5); back = document.createElement('canvas'); back.width = W * q; back.height = H * q; const c = back.getContext('2d'); c.scale(q, q);
        let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b0d08'); g.addColorStop(.45, '#4a2a18'); g.addColorStop(1, '#1d0e08'); c.fillStyle = g; c.fillRect(0, 0, W, H); g = c.createRadialGradient(W * .5, H * .2, 10, W * .5, H * .2, H * .7); g.addColorStop(0, 'rgba(255,190,110,.55)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(20,8,4,${.12 + i * .02})`; c.fillRect(0, H * (.70 + i * .035), W, 2); }
      },
      draw(t, dt) {
        const r = D.fit(cv, W, H, 1.6e6); x.setTransform(r, 0, 0, r, 0, 0); x.drawImage(back, 0, 0, W, H);
        const cx = D.phone() ? W / 2 : W * .63, w0 = Math.min(W * (D.phone() ? .84 : .62), H * .92), far = w0 * .40, yF = H * .20, yW = H * .46, yB = H * .60, o = D.over(root.getBoundingClientRect());
        /* weave: by itself slowly, faster when a hand moves across */
        let sp = 9; if (o && ox !== null) sp += Math.min(90, Math.abs(o.x - ox) / dt * .05); ox = o ? o.x : null; let run = want > 0 && !root.classList.contains('fin');
        if (run) { const add = Math.min(want, sp * dt); want -= add; sh += add; while (sh >= 1) { sh--; const made = picks.length * NEED - want, i = clamp(Math.floor((made - .01) / NEED), 0, 2); rows.unshift({ s: picks[i], n: made | 0 }); if (rows.length > 260) rows.pop(); } if (want <= .001) { want = 0; if (picks.length === 3) setTimeout(finish, D.calm ? 0 : 500); } }
        const wAt = y => { const k = (y - yF) / (yB - yF); return far + (w0 * .86 - far) * Math.pow(k, 1.15); };
        /* warp threads */
        const n = D.phone() ? 70 : 130, lift = run ? Math.sin(t * 12) * 5 : 0; for (let i = 0; i <= n; i++) { const u = i / n - .5; x.strokeStyle = i % 2 ? 'rgba(250,226,180,.55)' : 'rgba(200,150,90,.5)'; x.lineWidth = .8; x.beginPath(); x.moveTo(cx + u * far, yF); x.quadraticCurveTo(cx + u * wAt((yF + yW) / 2), (yF + yW) / 2 + (i % 2 ? lift : -lift), cx + u * wAt(yW), yW); x.stroke(); }
        const beam = (y, w, h, d) => { const g = x.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, '#c98f55'); g.addColorStop(.35, '#8a5428'); g.addColorStop(1, '#3a1f0e'); x.fillStyle = g; x.fillRect(cx - w / 2, y - h / 2, w, h); if (d) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(cx - w / 2, y + h / 2, w, 5); } };
        beam(yF, far * 1.25, H * .022, 1);
        /* harness frames */
        [.32, .37].forEach((k, i) => { const y = H * k + (i ? lift : -lift), w = wAt(y) * 1.1; beam(y - H * .05, w, H * .010); beam(y + H * .012, w, H * .010); });
        /* cloth on the loom, then hanging down in front */
        const step = 3, flat = [], hw = w0 * .86; let k = 0; const draw = (row, y, h, w, l) => { const im = silk(row.s), src = ((row.n || 0) * 10) % 440; x.drawImage(im, 0, src, 760, 12, cx - w / 2, y, w, h + .7); if (row.s && (row.n % NEED < 2)) { x.fillStyle = G; x.fillRect(cx - w / 2, y, w, h * .6); } if (l) { x.fillStyle = `rgba(20,4,0,${l})`; x.fillRect(cx - w / 2, y, w, h + .7); } };
        for (let y = yW; y < yB && rows[k]; k++) { const h = 2.2 + (y - yW) / (yB - yW) * 2.2; draw(rows[k], y - sh * 0, h, wAt(y), .10); y += h; }
        for (let y = yB; y < H && rows[k]; k++) { const h = 5; draw(rows[k], y, h, hw * (1 + .006 * Math.sin(y * .03 + t)), clamp((y - yB) / H * .8, 0, .5) + (y < yB + 26 ? .25 : 0)); y += h; }
        const e = x.createLinearGradient(cx - hw / 2, 0, cx + hw / 2, 0); e.addColorStop(0, 'rgba(230,180,80,.95)'); e.addColorStop(.018, 'rgba(230,180,80,.95)'); e.addColorStop(.022, 'rgba(0,0,0,.25)'); e.addColorStop(.1, 'rgba(0,0,0,0)'); e.addColorStop(.9, 'rgba(0,0,0,0)'); e.addColorStop(.978, 'rgba(0,0,0,.25)'); e.addColorStop(.982, 'rgba(230,180,80,.95)'); e.addColorStop(1, 'rgba(230,180,80,.95)'); x.fillStyle = e; x.fillRect(cx - hw / 2, yB, hw, H - yB);
        beam(yB, w0, H * .038, 1);
        /* reed and shuttle */
        const ry = yW - 6 - (run ? Math.abs(Math.sin(t * 6)) * H * .035 : H * .03), rw = wAt(ry) * 1.08; beam(ry - H * .035, rw, H * .012); beam(ry, rw, H * .012); for (let i = 0; i <= 90; i++) { x.fillStyle = 'rgba(230,190,120,.45)'; x.fillRect(cx - rw / 2 + i * rw / 90, ry - H * .032, .8, H * .03); }
        const u = run ? Math.sin(t * 6) * .5 : (o ? clamp((o.x - cx) / rw, -.5, .5) : -.5), sx = cx + u * rw * .92; x.save(); x.translate(sx, yW - 3); x.fillStyle = '#e8b878'; x.beginPath(); x.moveTo(-42, 0); x.quadraticCurveTo(0, -15, 42, 0); x.quadraticCurveTo(0, 11, -42, 0); x.fill(); const last = picks && picks[picks.length - 1]; x.fillStyle = last ? last.a : '#8a5428'; x.fillRect(-17, -5, 34, 6); x.restore();
        /* posts */
        for (const s of [-1, 1]) { const a = cx + s * w0 * .53, g = x.createLinearGradient(a - 14, 0, a + 14, 0); g.addColorStop(0, '#5a3218'); g.addColorStop(.4, '#c08a50'); g.addColorStop(1, '#3a1f0e'); x.fillStyle = g; x.fillRect(a - 13, H * .30, 26, H); }
      }
    });
    D.loomPick = i => pick(D.loomSilks[i], silks.children[i]);
  })();

  /* ---------- the last silk ---------- */
  (function () {
    const root = $('#foot'), cv = $('.bg', root), x = cv.getContext('2d'), s = { a: '#a3122a', b: '#5e0d2c', c: '#4a0a24', m: 0 }; let W, H, tex, rev = 0, ptr = [0, 0, 0];
    D.stage({
      el: root, show(on) { if (!on) rev = 0; },
      resize() { W = root.clientWidth; H = root.clientHeight; const c = document.createElement('canvas'), k = Math.min(1.5, 2000 / W, devicePixelRatio); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.textAlign = 'center'; let z = 300; g.font = `800 ${z}px ${FONT}`; z = Math.min(H * .46, z * W * .90 / g.measureText(D.brand.stitched).width); g.font = `800 ${z}px ${FONT}`; g.fillText(D.brand.stitched, W / 2, H * (D.phone() ? .26 : .22) + z * .5); if (tex) D.silk.forget(tex); tex = c; },
      draw(t, dt) { D.fit(cv, W, H, 1.4e6); const o = D.over(root.getBoundingClientRect()); if (o) { ptr[0] = lerp(ptr[0], o.x / H, 9, dt); ptr[1] = lerp(ptr[1], 1 - o.y / H, 9, dt); } ptr[2] = lerp(ptr[2], o ? .9 : 0, 4, dt); if (root.getBoundingClientRect().top < innerHeight * .6 || D.calm) rev = D.calm ? 2 : Math.min(1.2, rev + dt * .55); D.silk.draw(x, cv.width, cv.height, { s, t, fold: .7, freq: D.phone() ? 14 : 8, border: .15, scale: 1, tex, rev, ptr }); }
    });
  })();
})();
