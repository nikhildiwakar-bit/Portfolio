/* Hero, six moods, try the look, one endless saree */
(function () {
  const { $, $$, el, lerp, clamp, ease } = D;
  const FONT = '"Anek Latin",system-ui,sans-serif'; D.FONT = FONT;

  /* ---------- hero: one hanging silk, a fold rolls across and changes it ---------- */
  (function () {
    const root = $('#hero'), cv = $('.bg', root), ctx = cv.getContext('2d'), fig = $('.fig', root), [fa, fb] = $$('canvas', fig), dots = $('.dots', root);
    let cur = 0, nxt = null, p = 0, tex = null, touched = false, nextAt = 0, shown = 0, ptr = [0, 0, 0], figs = {}, W, H;
    D.hero.forEach((s, i) => { const b = el(`<button aria-label="${s.name}" title="${s.name}" style="--a:${s.a};--b:${s.b}"></button>`); b.onclick = () => { touched = true; go(i); }; dots.append(b); });
    const woman = i => figs[i] || (figs[i] = D.figure(Math.min(1500, fig.clientHeight * Math.min(devicePixelRatio, 2)), { s: D.hero[i], skin: 0, hair: 0 }));
    const put = (c, i) => { const f = woman(i); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0); };
    function text() {
      const c = document.createElement('canvas'), k = Math.min(1, 1800 / W) * Math.min(devicePixelRatio, 1.5); c.width = W * k; c.height = H * k;
      const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
      const phone = D.phone(), lines = phone ? ['Silk for the', 'woven divine.'] : ['Silk for', 'the woven', 'divine.'];
      const size = phone ? W * .148 : Math.min(H * .185, W * .096); x.font = `800 ${size}px ${FONT}`;
      lines.forEach((l, i) => x.fillText(l, phone ? W * .055 : W * .05, (phone ? H * .10 + 24 : H * .17) + size * (.72 + i * .88)));
      if (tex) D.silk.forget(tex); tex = c;
    }
    function info() { const s = D.hero[nxt === null ? cur : nxt]; $('.info h2', root).textContent = s.name; $('.info p', root).textContent = `${s.kind} silk, ${D.rupee(s.price)}`; [...dots.children].forEach((b, i) => b.setAttribute('aria-pressed', D.hero[i] === s)); }
    function go(i) { i = (i + D.hero.length) % D.hero.length; if (nxt !== null || i === cur) return; nxt = i; p = 0; put(fb, i); info(); if (D.calm) { cur = i; nxt = null; put(fa, i); } sc.dirty = true; }
    $('[data-a=prev]', root).onclick = () => { touched = true; go(cur - 1); }; $('[data-a=next]', root).onclick = () => { touched = true; go(cur + 1); };
    $('[data-a=add]', root).onclick = () => D.addSaree(D.hero[nxt === null ? cur : nxt]);
    let dx = 0; D.drag(root, { start() { dx = 0; }, move(d) { dx += d; }, end() { if (Math.abs(dx) > 40) { touched = true; go(cur + (dx < 0 ? 1 : -1)); } } }); D.keys(root, () => go(cur - 1), () => go(cur + 1));
    const sc = D.stage({
      el: root,
      init() { info(); },
      resize() { W = root.clientWidth; H = root.clientHeight; figs = {}; text(); put(fa, cur); fb.width = 1; },
      draw(t, dt) {
        const r = root.getBoundingClientRect(); D.fit(cv, W, H, 1.5e6);
        const o = D.over(r), as = W / H; if (o) { ptr[0] = lerp(ptr[0], o.x / H, 9, dt); ptr[1] = lerp(ptr[1], 1 - o.y / H, 9, dt); } ptr[2] = lerp(ptr[2], o ? 1 : 0, 4, dt);
        if (!nextAt) nextAt = t + 5; if (!touched && !D.calm && nxt === null && t > nextAt && shown < 8 && !D.introOn) { go(cur + 1); shown++; nextAt = t + 5.5; }
        let split; if (nxt !== null) { p += dt / 1.7; const e = ease(Math.min(1, p)); split = as + .35 - e * (as + .7);
          const fr = fig.getBoundingClientRect(), pts = [];
          for (let i = 0; i <= 10; i++) { const y = fr.top - r.top + fr.height * i / 10, Y = 1 - y / H, x = (split + .06 * Math.sin(Y * 3 + 1) + .03 * Math.sin(Y * 7 + t)) * H - (fr.left - r.left); pts.push([x, fr.height * i / 10]); }
          const s = pts.map(a => `${a[0].toFixed(1)}px ${a[1].toFixed(1)}px`).join(','), big = 4000;
          fa.style.clipPath = `polygon(-${big}px 0,${s},-${big}px 100%)`; fb.style.clipPath = `polygon(${big}px 0,${s},${big}px 100%)`; fb.style.opacity = 1;
          if (p >= 1) { cur = nxt; nxt = null; split = undefined; put(fa, cur); fa.style.clipPath = ''; fb.style.opacity = 0; } }
        D.silk.draw(ctx, cv.width, cv.height, { s: D.hero[cur], s2: nxt === null ? null : D.hero[nxt], split, t, quiet: D.phone() ? 2 : 1, fold: .8, freq: D.phone() ? 13 : 8.5, scale: D.phone() ? 1.25 : 1.1, border: D.phone() ? .13 : .16, ptr, tex });
      }
    });
    root._go = go;
  })();

  /* ---------- six moods: the curtain keeps its width and gathers ---------- */
  (function () {
    const root = $('#moods'), box = $('.arches', root); let act = -1, auto = 0, nextAt = 0, hover = -1, turn = 0;
    const A = D.moods.map((m, i) => {
      const e = el(`<a class="arch" href="${m.to}"><span class="fr"><span class="in" style="--w1:${m.w1};--w2:${m.w2}"><canvas class="f"></canvas><canvas class="c"></canvas></span></span><span class="t"><b>${m.name}</b><small>Step inside →</small></span></a>`);
      box.append(e); const a = { e, m, o: 0, c: $('.c', e), f: $('.f', e), last: -1 };
      e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') hover = i; }); e.addEventListener('pointerleave', () => { if (hover === i) hover = -1; });
      e.addEventListener('focus', () => { hover = i; }); e.addEventListener('blur', () => { hover = -1; });
      e.addEventListener('click', ev => { if (act !== i) { ev.preventDefault(); ev.stopImmediatePropagation(); hover = act = i; if (D.phone()) e.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } });
      return a;
    });
    D.stage({
      el: root, always: true,
      resize() { A.forEach((a, i) => { const h = a.e.clientHeight * .93, f = D.figure(Math.min(1000, h * Math.min(devicePixelRatio, 1.6)), { s: a.m.s, skin: (i * 3 + 1) % 4, hair: (i + 1) % 2, flip: i % 2, bride: i === 1 }); a.f.width = f.width; a.f.height = f.height; a.f.getContext('2d').drawImage(f, 0, 0); a.last = -1; }); },
      draw(t, dt) {
        if (D.phone()) { const mid = box.scrollLeft + box.clientWidth / 2; let b = 0, bd = 1e9; A.forEach((a, i) => { const d = Math.abs(a.e.offsetLeft + a.e.offsetWidth / 2 - mid); if (d < bd) { bd = d; b = i; } }); act = b; }
        else if (hover >= 0) { act = hover; nextAt = t + 4; } else if (t > nextAt) { act = (act + 1) % 6; nextAt = t + 3.6; }
        turn++;
        A.forEach((a, i) => {
          a.e.classList.toggle('on', i === act); a.o = D.calm ? +(i === act) : lerp(a.o, i === act ? 1 : 0, 3.4, dt);
          const moving = Math.abs(a.o - a.last) > .002; if (!moving && turn % 6 !== i && a.last >= 0) return; a.last = a.o;
          const w = a.c.clientWidth, h = a.c.clientHeight; if (w < 4) return; D.fit(a.c, w, h, 3e5); const x = a.c.getContext('2d'); x.clearRect(0, 0, a.c.width, a.c.height);
          const as = w / h; D.silk.draw(x, a.c.width, a.c.height, { s: a.m.s, t: t + i * 9, open: Math.max(.001, a.o), fold: 1, freq: 9 / as * .5, scale: 1.5, border: .11, seed: i });
          a.f.style.transform = `translateX(-50%) translateX(${(a.o * 9).toFixed(1)}px) scale(${(1.06 - .06 * a.o).toFixed(3)})`;
        });
      }
    });
  })();

  /* ---------- try the look: a line of women, each grows into the next place ---------- */
  (function () {
    const root = $('#look'), box = $('.line-up', root), ul = $('ul', root), N = D.looks.length; let pos = 0, tgt = 0, cur = -1, zoom = 0, zt = 0, pt = [50, 60], W, H;
    const AT = { Saree: [50, 196, 1.7], Blouse: [47, 58, 2.7], Necklace: [50, 41, 3.8], Earrings: [50, 25, 4], Bangles: [35, 98, 3.4], 'Waist belt': [50, 87, 3.2] };
    const ICON = { Saree: 'M6 4h12v16H6zM6 16h12M9 4v12M13 4v12', Blouse: 'M8 5c1 3 7 3 8 0l4 3-2 4-2-1v8H8v-8l-2 1-2-4z', Necklace: 'M5 5c0 12 14 12 14 0M12 14v3m-1.500 1.500a1.500 1.500 0 1 0 3 0a1.500 1.500 0 1 0-3 0', Earrings: 'M8 4v4m-3 6a3 4 0 0 1 6 0zM16 4v4m-3 6a3 4 0 0 1 6 0zM6 17h4M14 17h4', Bangles: 'M4 12a8 5 0 1 0 16 0a8 5 0 1 0-16 0M6.500 12a5.500 3 0 1 0 11 0a5.500 3 0 1 0-11 0', 'Waist belt': 'M3 10h18v4H3zM12 9a3 3 0 1 0 .01 0' };
    const L = D.looks.map((l, i) => { const c = document.createElement('canvas'); box.append(c); c.addEventListener('click', () => { const d = off(i); if (Math.round(d)) go(Math.round(tgt + d)); }); return { l, c }; });
    const off = i => { let d = (i - pos) % N; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return d; };
    function go(n) { tgt = n; zt = 0; }
    function info() {
      const i = ((Math.round(pos) % N) + N) % N; if (i === cur) return; cur = i; const l = D.looks[i], sum = l.pieces.reduce((a, p) => a + p[1], 0);
      $('h3', root).textContent = l.name; ul.innerHTML = '';
      l.pieces.forEach(([n, pr]) => { const b = el(`<li><button><svg viewBox="0 0 24 24"><path d="${ICON[n]}"/></svg><span>${n === 'Saree' ? l.s.name : n}</span><b>${D.rupee(pr)}</b></button></li>`), k = b.firstChild;
        const on = () => { const a = AT[n]; pt = [l.flip ? 100 - a[0] : a[0], a[1], a[2]]; zt = 1; $$('button', ul).forEach(q => q.classList.toggle('on', q === k)); }, no = () => { zt = 0; k.classList.remove('on'); };
        k.addEventListener('pointerenter', e => e.pointerType === 'mouse' && on()); k.addEventListener('pointerleave', e => e.pointerType === 'mouse' && no()); k.addEventListener('focus', () => k.matches(':focus-visible') && on()); k.addEventListener('blur', no);
        k.addEventListener('click', () => { if (D.pointer.touch) { zt && k.classList.contains('on') ? no() : on(); } else D.add(l.id + n, n === 'Saree' ? l.s.name : `${n}, ${l.name}`, pr, l.s, n === 'Saree' ? l.s.kind + ' silk' : 'One piece of the look'); }); ul.append(b); });
      $('.was', root).innerHTML = `All six for <b>${D.rupee(sum * .9)}</b> <s>${D.rupee(sum)}</s>`;
      $('.panel .btn', root).onclick = () => D.add(l.id, 'Full look: ' + l.name, sum * .9, l.s, 'Six pieces, 10% less');
    }
    const ar = $$('.arrows button', root); ar[0].onclick = () => go(Math.round(tgt) - 1); ar[1].onclick = () => go(Math.round(tgt) + 1);
    D.keys(root, () => go(Math.round(tgt) - 1), () => go(Math.round(tgt) + 1));
    D.drag(box, { start() { zt = 0; }, move(d) { tgt = pos = pos - d / (W * (D.phone() ? .5 : .16)); }, end(v) { tgt = Math.round(pos - v / 2600); } });
    D.stage({
      el: root, always: true,
      resize() { W = box.clientWidth; H = box.clientHeight; const h = Math.min(1500, H * Math.min(devicePixelRatio, 2) * 1.25); L.forEach(({ l, c }) => { const f = D.figure(h, l); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0); c.style.height = H + 'px'; }); },
      draw(t, dt) {
        pos = D.calm ? tgt : lerp(pos, tgt, 5.5, dt); zoom = D.calm ? zt : lerp(zoom, zt, 5, dt); info();
        const ph = D.phone(), cx = ph ? W / 2 : W * .40, sp = ph ? W * .40 : W * .15;
        L.forEach(({ c }, i) => {
          const d = off(i), a = Math.abs(d), k = 1 / (1 + a * .42), x = cx + Math.sign(d) * (1 - Math.pow(.74, a)) / .26 * sp;
          let tr = `translate(${x - H * .22}px,0) scale(${k})`, op = clamp(1.25 - a * .25, 0, 1) * clamp(4 - a, 0, 1), bl = a < .5 ? 0 : Math.min(3, (a - .3) * 1.3);
          if (zoom > .002) { if (a < .5) { const z = 1 + (pt[2] - 1) * zoom, u = H / 250, px = (pt[0] + 5) * u - H * .22, py = pt[1] * u, tx = (ph ? W / 2 : W * .42) - (cx + px), ty = H * .45 - py; tr = `translate(${x - H * .22 + (tx - px * (z - 1)) * zoom ** .0 * (zoom)}px,${(ty) * zoom + (H - py) * (z - 1)}px) scale(${z})`; tr = `translate(${x - H * .22 + tx * zoom - px * (z - 1)}px,${ty * zoom + (H - py) * (z - 1)}px) scale(${z})`; } else op *= 1 - zoom * .9; }
          if (!ph) op *= clamp((W * .655 - x) / (W * .06), 0, 1);
          c.style.transform = tr; c.style.opacity = op; c.style.filter = bl > .15 ? `blur(${bl.toFixed(1)}px)` : ''; c.style.zIndex = 20 - Math.round(a * 2); c.style.visibility = op < .02 ? 'hidden' : '';
        });
      }
    });
  })();

  /* ---------- one endless saree with panels woven in ---------- */
  (function () {
    const root = $('#muse'), cv = $('.bg', root), ctx = cv.getContext('2d'), M = D.muse, N = M.length; let atlas, pos = .5, tgt = .5, nextAt = 0, cur = -1, enter = 0, held = false, W, H, seen = false;
    const at = () => ((Math.floor(pos) % N) + N) % N;
    const go = d => { tgt = Math.floor(tgt) + .5 + d; nextAt = performance.now() / 1000 + 7; };
    const b = $$('.cap .ar', root); b[0].onclick = () => go(-1); b[1].onclick = () => go(1); D.keys(root, () => go(-1), () => go(1));
    $('.cap .btn', root).onclick = () => D.addSaree(M[at()]);
    D.drag(root, { start() { held = true; }, move(d) { const h0 = Math.min(.33, W / H * .56); pos = tgt = pos - d / H / (2 * h0 * .74); }, end(v) { held = false; tgt = Math.floor(pos - v / 2200) + .5; nextAt = performance.now() / 1000 + 6; } });
    D.stage({
      el: root,
      init() {
        const pw = 400, ph = 478; atlas = document.createElement('canvas'); atlas.width = pw * 5; atlas.height = ph * 2; const x = atlas.getContext('2d');
        M.forEach((s, i) => { x.save(); x.translate((i % 5) * pw, (i / 5 | 0) * ph); x.beginPath(); x.rect(0, 0, pw, ph); x.clip();
          const g = x.createRadialGradient(pw / 2, ph * .34, 20, pw / 2, ph * .4, ph * .8); g.addColorStop(0, ['#fbe7c4', '#f6d3c0', '#e9e3f3', '#dfeee4'][i % 4]); g.addColorStop(1, ['#c98a48', '#a8503c', '#7763a0', '#5c8f7c'][i % 4]); x.fillStyle = g; x.fillRect(0, 0, pw, ph);
          x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; for (let k = 0; k < 28; k++) { x.save(); x.translate(pw / 2, ph * .30); x.rotate(k / 28 * 6.283); x.beginPath(); x.ellipse(0, -138, 11, 26, 0, 0, 7); x.stroke(); x.restore(); }
          x.beginPath(); x.arc(pw / 2, ph * .30, 106, 0, 7); x.stroke();
          const f = D.figure(1010, { s, skin: i % 4, hair: (i * 7 % 3) ? 0 : 1, flip: i % 2, long: i % 3 === 0 }); x.drawImage(f, pw / 2 - f.width / 2, 22); x.restore(); });
      },
      resize() { W = root.clientWidth; H = root.clientHeight; },
      show(on) { if (on) seen = true; },
      draw(t, dt) {
        D.fit(cv, W, H, 1.4e6); if (!nextAt) nextAt = t + 4; if (!held && !D.calm && t > nextAt) { tgt += 1; nextAt = t + 4.2; }
        pos = D.calm ? tgt : lerp(pos, tgt, held ? 30 : 2.6, dt); enter = D.calm ? 1.2 : Math.min(1.2, enter + (seen ? dt * .6 : 0));
        const glow = clamp(1.15 - Math.abs(pos - Math.floor(pos) - .5) * 2.3, 0, 1), i = at();
        if (!D.silk.ribbon(ctx, cv.width, cv.height, { t, pos, glow, enter, s: { a: '#b0122c', b: '#6a0f3a' }, tex: atlas })) { ctx.fillStyle = '#1a070b'; ctx.fillRect(0, 0, cv.width, cv.height); const w = cv.height * .4; ctx.drawImage(atlas, (i % 5) * 400, (i / 5 | 0) * 478, 400, 478, cv.width / 2 - w / 2, cv.height * .24, w, w * 1.195); }
        if (i !== cur) { cur = i; $('.cap h3', root).textContent = M[i].name; $('.cap p', root).textContent = `${M[i].kind} silk, ${D.rupee(M[i].price)}`; }
      }
    });
  })();
})();
