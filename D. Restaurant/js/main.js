(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rs = n => '₹' + n.toLocaleString('en-IN'), gr = n => Math.round(n).toLocaleString('en-IN') + ' g';
  const img = id => `<img src="img/${id}.webp" alt="" loading="lazy">`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const pic = p => p.items ? p.items[0] : null;

  /* ================= order, shared by every section ================= */
  const KEY = 'd-restaurant-order';
  let cart = {}, packed = false;
  try { for (const [k, n] of Object.entries(JSON.parse(localStorage.getItem(KEY)) || {})) if (CATALOG[k] && n > 0) cart[k] = Math.min(99, n | 0); } catch {}
  const sum = f => Object.entries(cart).reduce((s, [k, n]) => s + CATALOG[k][f] * n, 0);
  function add(id, n = 1, quiet) {
    if (packed) newOrder();
    cart[id] = clamp((cart[id] || 0) + n, 0, 99); if (!cart[id]) delete cart[id];
    drawCart(); if (n > 0 && !quiet) toast(CATALOG[id].name + ' added');
  }
  let tt; const toast = s => { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 1600); };
  function drawCart() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {}
    const ids = Object.keys(cart), total = sum('price');
    $('#cartBtn').textContent = ids.length ? 'Order ' + rs(total) : 'Order';
    $('#lines').innerHTML = ids.map(k => { const p = CATALOG[k];
      return `<li data-id="${k}">${img(pic(p) || k)}<div><b>${p.name}</b><small>${gr(p.g)}</small></div><div class="q"><button data-n="-1" aria-label="One less ${p.name}">−</button><output>${cart[k]}</output><button data-n="1" aria-label="One more ${p.name}">+</button></div><em>${rs(p.price * cart[k])}</em></li>`; }).join('')
      || '<li class="none">Nothing here yet. Add a combo, a pizza or whatever is on the scale.</li>';
    $('#totG').textContent = ids.length ? gr(sum('g')) + ' of food' : ''; $('#totP').textContent = ids.length ? rs(total) : '';
    $('#place').textContent = ids.length ? 'Place order, ' + rs(total) : 'Your order is empty'; $('#place').disabled = !ids.length;
  }
  $('#lines').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return;
    const id = b.closest('li').dataset.id, n = b.dataset.n; add(id, +n, true); $(`#lines [data-id="${id}"] [data-n="${n}"]`)?.focus(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) add(b.dataset.add); });

  /* ================= 3D: one renderer, copied into each section ================= */
  const T = THREE, stages = [], tweens = [];
  let gl = null, env;
  try { gl = new T.WebGLRenderer({antialias: true, alpha: true}); } catch { document.body.classList.add('no3d'); }
  if (gl) {
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor(0, 0);
    gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = .92;
    env = new T.PMREMGenerator(gl).fromScene(new T.RoomEnvironment(), .04).texture;
  }
  function tween(ms, fn, delay = 0) { if (calm) { ms = 1; delay = Math.min(delay, 200); } tweens.push({t0: performance.now() + delay, ms, fn}); }
  const land = t => { const n = 7.5625, d = 2.75; return t < 1/d ? n*t*t : t < 2/d ? n*(t -= 1.5/d)*t + .75 : t < 2.5/d ? n*(t -= 2.25/d)*t + .9375 : n*(t -= 2.625/d)*t + .984375; };
  const soft = t => 1 - (1 - t) ** 3;
  // Drops an object from above and squashes it a little when it lands.
  function drop(o, y, delay = 0, from = 7, ms = 750) {
    o.position.y = y + from; o.visible = false;
    tween(ms, t => { if (o.userData.gone) return; o.visible = true; o.position.y = y + from * (1 - land(t)); const s = t > .36 && t < .7 ? Math.sin((t - .36) / .34 * Math.PI) * .1 : 0; o.scale.set(1 + s * .6, 1 - s, 1 + s * .6); }, delay);
  }
  // fit = [width, height] of the world that must stay visible around `look`
  function stage(sel, o) {
    const cv = $(sel + ' .stage'), scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 120);
    scene.environment = env; scene.environmentIntensity = .55;
    const sun = new T.DirectionalLight('#fff1d8', 3.1); sun.position.set(-5, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30}); scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShadowMaterial({color: '#2b0010', opacity: .32})); floor.receiveShadow = true; scene.add(floor);
    const root = new T.Group(); scene.add(root);
    const s = {cv, ctx: cv.getContext('2d'), scene, cam, root, floor, ...o}; stages.push(s); return s;
  }
  function render(s, w, h, dpr) {
    const asp = w / h, tan = Math.tan(s.cam.fov * Math.PI / 360), phone = w < 700, [fw, fh] = phone && s.fitPhone || s.fit, look = phone && s.lookPhone || s.look;
    const d = Math.max(fh / 2 / tan, fw / 2 / tan / asp);
    s.cam.aspect = asp; s.cam.position.set(...s.dir).normalize().multiplyScalar(d).add(new T.Vector3(...look)); s.cam.lookAt(...look); s.cam.updateProjectionMatrix();
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (s.cv.width !== W || s.cv.height !== H) { s.cv.width = W; s.cv.height = H; }
    const g = gl.domElement; if (g.width < W || g.height < H) gl.setSize(Math.max(W, g.width), Math.max(H, g.height), false);
    gl.setViewport(0, 0, W, H); gl.setScissor(0, 0, W, H); gl.setScissorTest(true); gl.render(s.scene, s.cam);
    s.ctx.clearRect(0, 0, W, H); s.ctx.drawImage(g, 0, g.height - H, W, H, 0, 0, W, H);
  }
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.04, (now - last) / 1000); last = now;
    for (let i = tweens.length; i--;) { const w = tweens[i], t = (now - w.t0) / w.ms; if (t < 0) continue; if (t >= 1) tweens.splice(i, 1); w.fn(clamp(t)); }
    if (!gl) return;
    const dpr = Math.min(devicePixelRatio || 1, innerWidth < 900 ? 1.5 : 1.75);
    for (const s of stages) { const r = s.cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) continue; if (!s.ready) { s.ready = true; s.init?.(); } s.tick?.(now / 1000, dt); render(s, r.width, r.height, dpr); }
  }
  // Horizontal swipe without stealing vertical scrolling
  function swipe(el, go) { let x = null; el.addEventListener('pointerdown', e => { x = e.target.closest('button,a') ? null : e.clientX; }); addEventListener('pointerup', e => { if (x === null) return; const d = e.clientX - x; x = null; if (Math.abs(d) > 45) go(d < 0 ? 1 : -1); }); }

  /* ================= combos ================= */
  let combo = 0; const hero = $('#combos');
  const sHero = gl && stage('#combos', {fit: [9.6, 6.2], look: [.3, .95, 0], fitPhone: [7.2, 8], lookPhone: [.5, 1, 0], dir: [0, .3, 1],
    tick(t) { if (!calm) this.root.rotation.y = Math.sin(t * .5) * .1; }});
  function showCombo(i, first) {
    combo = (i + COMBOS.length) % COMBOS.length; const c = COMBOS[combo], w = $('.word');
    for (const [k, v] of Object.entries({wall: c.wall, floor: c.floor, letter: c.letter, tx: c.ink})) hero.style.setProperty('--' + k, v);
    w.textContent = c.word; fitWord();
    if (!first && !calm) w.animate([{opacity: 0, translate: '0 60px'}, {opacity: 1, translate: '0 0'}], {duration: 450, easing: 'cubic-bezier(.2,1.3,.4,1)'});
    $('#combos h1').textContent = c.name; $('#combos .say p').textContent = `${c.text} ${gr(c.g)} in all.`;
    $('#combos .price').innerHTML = `<s>${rs(c.was)}</s>${rs(c.price)}`;
    $$('#comboTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === combo));
    if (!sHero) return;
    sHero.root.children.forEach(o => o.userData.gone = true); sHero.root.clear();
    { const lo = Math.min(...c.at.map(a => a[0] - a[2] / 2)), hi = Math.max(...c.at.map(a => a[0] + a[2] * .42)); sHero.fitPhone[0] = hi - lo + .5; sHero.lookPhone[0] = (hi + lo) / 2; }
    c.items.forEach((id, k) => { const [x, z, size, turn] = c.at[k], o = Food.make(id, size); o.position.set(x, 0, z); o.rotation.y = turn; sHero.root.add(o); drop(o, 0, (first ? 300 : 0) + k * 130); });
  }
  function fitWord() { const w = $('.word'); w.style.fontSize = '200px'; const r = document.createRange(); r.selectNodeContents(w); const wide = r.getBoundingClientRect().width;
    w.style.fontSize = Math.min(200 * innerWidth * .93 / wide, innerHeight * .5) + 'px'; }
  $('#comboTabs').innerHTML = COMBOS.map((c, i) => `<button data-i="${i}">${c.name.replace('The ', '')}</button>`).join('');
  $('#comboTabs').onclick = e => e.target.dataset.i && showCombo(+e.target.dataset.i);
  $('#prev').onclick = () => showCombo(combo - 1); $('#next').onclick = () => showCombo(combo + 1);
  $('#comboAdd').onclick = () => add(COMBOS[combo].id); swipe(hero, d => showCombo(combo + d));

  /* ================= burger stack ================= */
  const through = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
  $('#layers').innerHTML = [...LAYERS].reverse().map(l => `<li><span>${l[1]}</span><span>${l[2]} g</span></li>`).join('');
  $('#stack .price').textContent = rs(ITEMS.special.price);
  let bLayers = [];
  gl && stage('#stack', {fit: [8.4, 5.4], look: [0, 1.35, 0], fitPhone: [4.2, 6.6], lookPhone: [0, 1, 0], dir: [0, .22, 1],
    init() { const b = Food.burger(LAYERS.map(l => l[0])); bLayers = [...b.children]; b.scale.setScalar(1.12); this.root.add(b); stack(); },
    tick(t) { this.root.rotation.y = calm ? .2 : t * .25; }});
  function stack() {
    const p = clamp(through($('#stack')) * 1.12) * LAYERS.length; let g = 0, now = 0;
    LAYERS.forEach((l, i) => { const k = clamp((p - i + .35) * 1.25), at = land(k); g += l[2] * clamp((k - .3) / .1); if (k > .3) now = i;
      const o = bLayers[i]; if (o) { o.visible = k > 0; o.position.y = o.userData.y + (1 - at) * 4.5; } });
    $('.weight').textContent = gr(g); $('#layerSay').textContent = LAYERS[now][1] + '. ' + LAYERS[now][3];
    $$('#layers li').forEach((li, k) => { const i = LAYERS.length - 1 - k; li.className = i === now ? 'in now' : i < now ? 'in' : ''; });
    $('#stack .buy').classList.toggle('wait', p < LAYERS.length - .3);
  }

  /* ================= menu cards ================= */
  const TINTS = [['#ffd0c4', '#6d0a28'], ['#fff0d4', '#2b0a1b'], ['#f5a800', '#2b0a1b'], ['#2b0a1b', '#ffe3b3']];
  function showMenu(i) {
    $('#menu').style.setProperty('--wall', MENU[i].wall); $$('#menuTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('#cards').innerHTML = MENU[i].items.map((id, k) => { const p = ITEMS[id], [c, ink] = TINTS[k];
      return `<button class="card" data-add="${id}" aria-label="Add ${p.name}, ${rs(p.price)}" style="--c:${c};--k:${ink};--i:${k}">${img(id)}<h3>${p.name}</h3><p>${p.text}</p><div class="meta"><strong>${rs(p.price)}</strong><span>${gr(p.g)}</span></div><i class="plus" aria-hidden="true" style="font-style:normal">+</i></button>`; }).join('');
  }
  $('#menuTabs').innerHTML = MENU.map((m, i) => `<button data-i="${i}">${m.name}</button>`).join('');
  $('#menuTabs').onclick = e => e.target.dataset.i && showMenu(+e.target.dataset.i);

  /* ================= kitchen scale ================= */
  const MAX = 9, FULL = 5000, pan = []; let needle, panG, ang = 0, vel = 0, dip = 0, dipV = 0;
  const SLOTS = [[0, .35, 0], [-1.1, .5, 0], [1.1, .5, 0], [-.6, -.75, 0], [.6, -.75, 0], [-.55, .1, 1], [.55, .1, 1], [0, -.3, 1.05], [0, .1, 2]];
  const weight = () => pan.reduce((s, x) => s + ITEMS[x.id].g, 0);
  gl && stage('#scale', {fit: [11, 7.6], look: [.15, 2.5, 0], fitPhone: [5.4, 6.6], lookPhone: [0, 2.75, 0], dir: [0, .2, 1],
    init() {
      const {mesh, mat, lathe} = Food, red = mat('#a9143c', .3, {clearcoat: .8});
      const s = new T.Shape().moveTo(-1.45, 0).lineTo(1.45, 0).quadraticCurveTo(1.6, 0, 1.55, .3).lineTo(1.1, 2.1).quadraticCurveTo(1.05, 2.35, .8, 2.35).lineTo(-.8, 2.35).quadraticCurveTo(-1.05, 2.35, -1.1, 2.1).lineTo(-1.55, .3).quadraticCurveTo(-1.6, 0, -1.45, 0);
      this.root.add(mesh(new T.ExtrudeGeometry(s, {depth: 1.3, bevelSize: .1, bevelThickness: .1, bevelSegments: 6, curveSegments: 16}), red, 0, .1, -.75));
      const face = Food.canvasTex(512, 512, x => { x.fillStyle = '#fff6e2'; x.fillRect(0, 0, 512, 512); x.translate(256, 256);
        for (let i = 0; i < 50; i++) { x.save(); x.rotate(i / 50 * Math.PI * 2); x.fillStyle = '#2b0a1b'; x.fillRect(-2, -238, i % 5 ? 3 : 7, i % 5 ? 18 : 34); x.restore(); }
        x.fillStyle = '#2b0a1b'; x.font = '34px Bowlby'; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.fillText(i ? i + ' kg' : '0', Math.sin(a) * 165, -Math.cos(a) * 165); } Food.logo(x, 0, 75, 70, '#a9143c'); });
      const dial = new T.Mesh(new T.CircleGeometry(.86, 64), new T.MeshBasicMaterial({map: face, toneMapped: false})); dial.position.set(0, 1.2, .68); this.root.add(dial);
      this.root.add(mesh(new T.TorusGeometry(.88, .07, 16, 64), mat('#d5d9dc', .2, {metalness: .95}), 0, 1.2, .67));
      needle = new T.Group(); needle.position.set(0, 1.2, .72); needle.add(mesh(new T.BoxGeometry(.05, .72, .02), mat('#d8274f', .4), 0, .28), mesh(new T.CylinderGeometry(.08, .08, .05, 24).rotateX(Math.PI / 2), mat('#2b0a1b', .4))); this.root.add(needle);
      panG = new T.Group(); const steel = mat('#d8dcdf', .24, {metalness: .95, side: T.DoubleSide});
      panG.add(mesh(new T.CylinderGeometry(.2, .3, .5, 32), steel, 0, -.2, 0), mesh(lathe([[0, 0], [1.3, .02], [2, .18], [2.25, .36], [2.2, .38], [1.95, .24], [0, .06]]), steel)); panG.position.y = 2.75; this.root.add(panG);
      pan.forEach(place);
    },
    tick(t, dt) {
      const goal = Math.min(.985, weight() / FULL) * Math.PI * 2; vel += ((goal - ang) * 70 - vel * 7) * dt; ang += vel * dt; if (calm) ang = goal; needle.rotation.z = -ang;
      dipV += (-dip * 160 - dipV * 11) * dt; dip += dipV * dt; panG.position.y = 2.75 + dip - weight() / FULL * .12;
    }});
  function place(x, i) { if (!panG) return; const [px, pz, lv] = SLOTS[i], o = Food.make(x.id, 1.45); o.position.set(px, 0, pz); o.rotation.y = i * .7; x.o = o; panG.add(o); drop(o, .16 + lv * .85, 0, 4, 650); setTimeout(() => { dipV -= 1.6; }, calm ? 0 : 240); }
  const matchCombo = () => { const k = pan.map(x => x.id).sort().join(); return COMBOS.find(c => [...c.items].sort().join() === k); };
  function drawScale() {
    const c = matchCombo(), full = pan.reduce((s, x) => s + ITEMS[x.id].price, 0);
    $('#scaleG').textContent = gr(weight()); $('#scaleP').innerHTML = !pan.length ? '' : c ? `<s>${rs(full)}</s>${rs(c.price)}` : rs(full);
    $('#scaleSay').textContent = !pan.length ? 'The pan is empty. Try a D Special, fries and a cola.' : c ? `That is ${c.name}. You save ${rs(full - c.price)}.` : pan.length === MAX ? 'The pan is full.' : '';
    for (const b of ['#scaleUndo', '#scaleClear', '#scaleAdd']) $(b).disabled = !pan.length;
  }
  const lift = x => { if (x.o) { x.o.userData.gone = true; panG.remove(x.o); } };
  function drop1(id) { if (pan.length >= MAX) return toast('The pan is full'); const x = {id}; pan.push(x); place(x, pan.length - 1); drawScale(); }
  $('#scaleItems').innerHTML = SCALE.map(id => `<button data-i="${id}">${img(id)}${ITEMS[id].name}<br>${rs(ITEMS[id].price)}</button>`).join('');
  $('#scaleItems').onclick = e => { const b = e.target.closest('button'); if (b) drop1(b.dataset.i); };
  $('#scaleUndo').onclick = () => { lift(pan.pop()); drawScale(); };
  const clearPan = () => { pan.splice(0).forEach(lift); drawScale(); }; $('#scaleClear').onclick = clearPan;
  $('#scaleAdd').onclick = () => { const c = matchCombo(), n = pan.length; if (c) add(c.id, 1, true); else pan.map(x => x.id).forEach(id => add(id, 1, true)); toast(c ? c.name + ' added' : n + (n > 1 ? ' things added' : ' thing added')); clearPan(); };

  /* ================= pizza ================= */
  let pz = 0, pie, strings, spin = 0, spinV = 0, pull = 0, pullNow = -1, grab = null;
  const sPizza = gl && stage('#pizza', {fit: [9.6, 7], look: [0, 0, .75], fitPhone: [5.9, 8.8], lookPhone: [0, 0, -.35], dir: [0, 1, .62],
    init() {
      const steel = Food.mat('#b9bfc2', .34, {metalness: .9, side: T.DoubleSide}); this.root.add(Food.mesh(Food.lathe([[0, .02], [2.5, .02], [2.72, .06], [2.8, .16], [2.74, .16], [2.6, .08], [0, .06]]), steel));
      strings = new T.Group(); strings.userData.m = Food.mat('#ffd98a', .3, {clearcoat: .5}); setPie();
    },
    tick(t, dt) {
      if (!grab) { spinV *= Math.exp(-2.2 * dt); spin += spinV * dt; } pie.rotation.y = spin;
      if (Math.abs(pull - pullNow) > .002) { pullNow = pull; const s = pie.children[0]; s.position.set(0, .1 + Math.sin(pull * Math.PI / 2) * .45, pull * 1.35); cheese(); }
    }});
  function setPie() { if (!strings) return; if (pie) sPizza.root.remove(pie); pie = Food.pizza(PIZZAS[pz]); pie.position.y = .07; pie.add(strings); sPizza.root.add(pie); pullNow = -1; }
  // Strands run from both cut edges of the pizza to the same place on the pulled slice.
  function cheese() {
    strings.children.forEach(m => m.geometry.dispose()); strings.clear(); if (pull < .03) return; const s = pie.children[0].position;
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const r = .45 + i * .27, a = side * Food.STEP / 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
      const A = new T.Vector3(x, .15, z), B = new T.Vector3(x, .14 + s.y, z + s.z), M = A.clone().lerp(B, .5); M.y -= .1 + .15 * pull * (i % 3); M.x -= side * .05;
      strings.add(Food.mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(A, M, B), 14, .05 * (1 - pull * .6) + (i % 2) * .012, 6), strings.userData.m)); }
  }
  function showPizza(i) { pz = i; const p = ITEMS[PIZZAS[i]]; $('#pizzaName').textContent = p.name; $('#pizzaSay').textContent = p.text + ' Grab it and spin it.'; $('#pizzaP').textContent = rs(p.price);
    $$('#pizzaTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); setPie(); if (!calm) { spinV = 0; tween(1100, k => { if (!grab && !spinV) spin = (soft(k) - 1) * Math.PI * 2; }); } }
  $('#pizzaTabs').innerHTML = PIZZAS.map((id, i) => `<button data-i="${i}">${img(id)}${ITEMS[id].name}</button>`).join('');
  $('#pizzaTabs').onclick = e => { const b = e.target.closest('button'); if (b) showPizza(+b.dataset.i); }; $('#pizzaAdd').onclick = () => add(PIZZAS[pz]);
  { const c = $('#pizza .stage'), end = () => { grab = null; };
    c.onpointerdown = e => { grab = {x: e.clientX, t: e.timeStamp}; spinV = 0; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!grab) return; const d = (e.clientX - grab.x) / 170, dt = Math.max(8, e.timeStamp - grab.t) / 1000; spin += d; spinV = clamp(d / dt, -12, 12); grab = {x: e.clientX, t: e.timeStamp}; }; c.onpointerup = c.onpointercancel = end; }

  /* ================= offers ================= */
  let of = 0, busy = false;
  function poster(i) { const o = OFFERS[i], d = document.createElement('div'); d.className = 'poster'; d.style.cssText = `--b:${o.bg};--r:${o.ray};--k:${o.ink}`;
    d.innerHTML = `<div class="t"><span>${o.title[0]}</span><span>${o.title[1]}</span></div><div class="f">${o.items.map(img).join('')}</div><div class="tag"><s>${rs(o.was)}</s><strong>${rs(o.price)}</strong></div>`; return d; }
  function showOffer(i) {
    if (busy) return; i = (i + OFFERS.length) % OFFERS.length; const box = $('#posters'), old = box.firstChild; if (old && i === of) return; of = i; const o = OFFERS[i];
    $('#offerName').textContent = o.name; $('#offerSay').textContent = `${o.text} You save ${rs(o.was - o.price)}.`; $('#offers .bar').style.cssText = `--b:${o.bg};--k:${o.ink}`;
    $$('#offerTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); box.prepend(poster(i)); if (!old) return; if (calm) return old.remove();
    busy = true; const jag = [...Array(25)].map((_, k) => `${50 + (k % 2 ? 1.1 : -1.1) + Math.sin(k * 1.7) * 1.6}% ${k / 24 * 100}%`);
    const L = old, R = old.cloneNode(true); box.append(R); L.style.clipPath = `polygon(0 0,${jag.join()},0 100%)`; R.style.clipPath = `polygon(100% 0,${jag.join()},100% 100%)`;
    const opt = {duration: 850, easing: 'cubic-bezier(.6,0,.7,.4)', fill: 'forwards'}; L.style.transformOrigin = '0 100%'; R.style.transformOrigin = '100% 100%';
    L.animate([{transform: 'none'}, {transform: 'translateX(-3%) rotate(-3deg)', offset: .35}, {transform: 'translate(-75%,20%) rotate(-24deg)'}], opt);
    R.animate([{transform: 'none'}, {transform: 'translateX(3%) rotate(3deg)', offset: .35}, {transform: 'translate(75%,20%) rotate(24deg)'}], opt).onfinish = () => { L.remove(); R.remove(); busy = false; };
  }
  $('#offerTabs').innerHTML = OFFERS.map((o, i) => `<button data-i="${i}" aria-label="${o.name}">${i + 1}</button>`).join('');
  $('#offerTabs').onclick = e => e.target.dataset.i && showOffer(+e.target.dataset.i); $('#tear').onclick = () => showOffer(of + 1); $('#offerAdd').onclick = () => add(OFFERS[of].id); swipe($('#offers'), d => showOffer(of + d));

  /* ================= order and packing ================= */
  let bag, bagTop, sticker, crate, W = 2.6, D = 1.5, H = 2.7;
  const sBag = gl && stage('#order', {fit: [6.7, 6], look: [0, 1.8, 0], dir: [.35, .3, 1],
    init() {
      const {mesh, mat} = Food, kraft = mat('#cf9a5c', .85, {side: T.DoubleSide}), tex = Food.canvasTex(512, 540, (x, w, h) => { x.fillStyle = '#e3b57c'; x.fillRect(0, 0, w, h); Food.logo(x, 256, 235, 330, '#a9143c'); x.font = '50px Bowlby'; x.fillText('RESTAURANT', 256, 430); });
      bag = new T.Group(); const f = mesh(new T.PlaneGeometry(W, H), mat('#fff', .85, {map: tex, side: T.DoubleSide}), 0, H / 2, D / 2), b = mesh(new T.PlaneGeometry(W, H), kraft, 0, H / 2, -D / 2);
      const l = mesh(new T.PlaneGeometry(D, H).rotateY(Math.PI / 2), kraft, -W / 2, H / 2), r = l.clone(); r.position.x = W / 2; bag.add(f, b, l, r);
      bagTop = mesh(new T.BufferGeometry(), mat('#dba869', .85, {side: T.DoubleSide})); bag.add(bagTop); fold(0);
      const st = Food.mesh(new T.CylinderGeometry(.5, .5, .04, 40).rotateX(Math.PI / 2), mat('#2b0a1b', .5)); sticker = new T.Group(); sticker.add(st); sticker.position.set(0, H + .05, D / 2 + .06); sticker.visible = false; bag.add(sticker);
      crate = mesh(new T.RoundedBoxGeometry(4.2, .4, 4.2, 3, .04), mat('#d9a566', .85), 0, .2); crate.visible = false; this.root.add(bag, crate);
    }, tick(t) { if (!calm) this.root.rotation.y = Math.sin(t * .6) * .08; }});
  // The rim of the bag: four quads whose upper edge closes to a line as k goes from 0 to 1.
  function fold(k) {
    const w = W / 2, d = D / 2, e = d * (1 - k) + .02, y = H + .75 - k * .1, lo = [[-w, d], [w, d], [w, -d], [-w, -d]], hi = [[-w, e], [w, e], [w, -e], [-w, -e]], p = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = [lo[i][0], H, lo[i][1]], b = [lo[j][0], H, lo[j][1]], c = [hi[j][0], y, hi[j][1]], q = [hi[i][0], y, hi[i][1]]; p.push(...a, ...b, ...c, ...a, ...c, ...q); }
    bagTop.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); bagTop.geometry.computeVertexNormals(); bagTop.geometry.computeBoundingSphere();
  }
  const LIM = {'f-name': v => v.trim() ? '' : 'Please tell us your name.', 'f-phone': v => /^(\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')) ? '' : 'Enter a 10 digit mobile number.', 'f-addr': v => pickup() || v.trim().length > 7 ? '' : 'Enter the full address.'};
  const pickup = () => $('#how-pick').checked, DRAFT = 'd-restaurant-form';
  const check = id => { const el = $('#' + id), m = LIM[id](el.value); el.nextElementSibling.textContent = m; el.setAttribute('aria-invalid', !!m); return !m; };
  $('#form').oninput = e => { $('#addrBox').hidden = pickup(); if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.id);
    try { sessionStorage.setItem(DRAFT, JSON.stringify([pickup(), ...Object.keys(LIM).map(k => $('#' + k).value)])); } catch {} };
  try { const d = JSON.parse(sessionStorage.getItem(DRAFT)); if (d) { $('#how-pick').checked = d[0]; Object.keys(LIM).forEach((k, i) => $('#' + k).value = d[i + 1]); $('#addrBox').hidden = d[0]; } } catch {}
  $('#form').onsubmit = e => { e.preventDefault(); const bad = Object.keys(LIM).filter(k => !check(k)); if (bad.length) return $('#' + bad[0]).focus(); if (Object.keys(cart).length) packOrder(); };
  function packOrder() {
    packed = true; const no = 100 + Math.floor(Math.random() * 900), rows = Object.entries(cart), foods = rows.flatMap(([k, n]) => (CATALOG[k].items || [k]).flatMap(i => Array(n).fill(i)));
    const box = foods.some(f => PIZZAS.includes(f)), inBag = foods.filter(f => !PIZZAS.includes(f)).slice(0, 8), gap = calm ? 0 : 420;
    $('#order').classList.add('packing'); $('#form').hidden = true; $('#slipTitle').textContent = 'Packing'; $('#slipNo').textContent = 'Order ' + no;
    $('#lines').innerHTML = rows.map(([k, n]) => `<li><span class="tick"></span><div><b>${CATALOG[k].name}</b></div><span>× ${n}</span><em>${rs(CATALOG[k].price * n)}</em></li>`).join('');
    const msg = `Order ${no} for ${SITE.name}\n` + rows.map(([k, n]) => `${n} x ${CATALOG[k].name}`).join('\n') + `\nTotal ${rs(sum('price'))}\n${$('#f-name').value}, ${$('#f-phone').value}\n${pickup() ? 'Pick up' : $('#f-addr').value}`;
    $('#wa').hidden = !SITE.whatsapp; $('#wa').href = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(msg)}`;
    cart = {}; try { localStorage.setItem(KEY, '{}'); } catch {} $('#cartBtn').textContent = 'Order';
    $('.bagbox').scrollIntoView({block: 'center', behavior: calm ? 'auto' : 'smooth'});
    let t = 500; const y = box ? .4 : 0;
    if (sBag && !sBag.ready) { sBag.ready = true; sBag.init(); }
    if (sBag) { fold(0); sticker.visible = false; crate.visible = false; crate.userData.gone = false;
      if (box) { drop(crate, .2, t - 200, 6); tween(300, k => { bag.position.y = Math.sin(k * Math.PI) * .6 + k * y; }, t - 400); t += 500; } }
    inBag.forEach((id, i) => { if (sBag) { const o = Food.make(id, 1.25); sBag.root.add(o); o.visible = false; tween(620, k => { o.visible = k < 1; o.position.set((i % 2 ? .4 : -.4), y + 5.6 - k * k * 5, 0); o.rotation.z = k * (i % 2 ? .8 : -.8); if (k >= 1) sBag.root.remove(o); }, t); } t += gap; });
    const start = 700, step = Math.max(150, (t - start) / rows.length); rows.forEach((_, i) => setTimeout(() => { const b = $$('#lines .tick')[i]; if (b) b.textContent = '✓'; }, calm ? 0 : start + step * (i + .8)));
    t += 300; if (sBag) { tween(500, k => fold(soft(k)), t);
      const label = new T.Mesh(new T.CircleGeometry(.47, 40), new T.MeshBasicMaterial({map: Food.canvasTex(256, 256, x => { x.fillStyle = '#f5a800'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#2b0a1b'; x.font = '96px Bowlby'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no, 128, 134); }), toneMapped: false})); label.position.z = .025; if (sticker.children[1]) sticker.remove(sticker.children[1]); sticker.add(label);
      tween(350, k => { sticker.visible = true; sticker.scale.setScalar(2.2 - 1.2 * soft(k)); }, t + 500); }
    setTimeout(() => { if (!packed) return; $('#slipTitle').textContent = 'All packed'; $('#done').hidden = false; }, calm ? 50 : t + 900);
  }
  function newOrder() { packed = false; $('#order').classList.remove('packing'); $('#form').hidden = false; $('#done').hidden = true; $('#slipTitle').textContent = 'Your order'; $('#slipNo').textContent = '';
    if (sBag && bag) { fold(0); sticker.visible = crate.visible = false; crate.userData.gone = true; bag.position.y = 0; } drawCart(); }
  $('#again').onclick = () => { newOrder(); $('#combos').scrollIntoView(); };

  /* ================= footer playground ================= */
  const balls = []; let ptr = null;
  const DW = 1.95, DD = .75, DH = 4.3; // half width, half depth and height of the giant D
  const sFoot = gl && stage('#foot', {fit: [11.5, 7.6], look: [0, 1.55, 0], fitPhone: [6.6, 9.4], lookPhone: [0, 1, 0], dir: [.12, .2, 1],
    init() {
      const s = new T.Shape().moveTo(-1.85, 0).lineTo(-.1, 0).bezierCurveTo(2.5, 0, 2.5, 4.2, -.1, 4.2).lineTo(-1.85, 4.2).lineTo(-1.85, 0);
      s.holes.push(new T.Path().moveTo(-.55, 1.15).lineTo(-.55, 3.05).lineTo(-.2, 3.05).bezierCurveTo(.75, 3.05, .75, 1.15, -.2, 1.15).lineTo(-.55, 1.15));
      this.root.add(Food.mesh(new T.ExtrudeGeometry(s, {depth: 1.1, bevelSize: .1, bevelThickness: .1, bevelSegments: 8, curveSegments: 40}), Food.mat('#b8123f', .32, {clearcoat: .7}), 0, .1, -.6));
      ['special', 'cola', 'donut', 'nuggets', 'fries', 'lime', 'samosa', 'kesar', 'paneer', 'slice'].forEach((id, i) => { const o = Food.make(id, 1.5), h = o.userData.h, r = .68, g = new T.Group(); o.children[0].position.y -= h / 2; g.add(o); this.root.add(g);
        balls.push({g, r, h: h / 2, p: new T.Vector3((i % 5 - 2) * 1.5 + .2, 5 + i * .9, i % 2 ? 1.5 : 2.4), v: new T.Vector3(), q: new T.Vector3((i - 4) * .3, 0, i % 3 - 1)}); });
    },
    tick(t, dt) { const edge = Math.min(4.6, this.cv.clientWidth / this.cv.clientHeight * 3.4); if (ptr) poke(); for (let k = 0; k < 2; k++) physics(dt / 2, edge);
      for (const b of balls) { b.g.position.copy(b.p); b.g.rotation.x += b.q.x * dt; b.g.rotation.z += b.q.z * dt; } }});
  function physics(dt, edge) {
    for (const b of balls) {
      b.v.y -= 16 * dt; b.p.addScaledVector(b.v, dt);
      // Near the ground the food rolls upright again and rests on its own base.
      const low = Math.min(b.r, b.h); if (b.p.y < low) { b.p.y = low; if (b.v.y < 0) b.v.y *= -.38; b.v.x *= Math.exp(-3 * dt); b.v.z *= Math.exp(-3 * dt); }
      if (b.p.y < low + .25) { const w = Math.exp(-9 * dt), up = v => Math.round(v / (Math.PI * 2)) * Math.PI * 2; b.q.multiplyScalar(w); b.g.rotation.x += (up(b.g.rotation.x) - b.g.rotation.x) * (1 - w); b.g.rotation.z += (up(b.g.rotation.z) - b.g.rotation.z) * (1 - w); }
      for (const [ax, lo, hi] of [['x', -edge, edge], ['z', -1.8, 3]]) { if (b.p[ax] < lo) { b.p[ax] = lo; b.v[ax] = Math.abs(b.v[ax]) * .5; } if (b.p[ax] > hi) { b.p[ax] = hi; b.v[ax] = -Math.abs(b.v[ax]) * .5; } }
      const n = new T.Vector3(clamp(b.p.x, -DW, DW), clamp(b.p.y, 0, DH), clamp(b.p.z, -DD, DD)), d = b.p.clone().sub(n), l = d.length();
      if (l < 1e-4) { b.p.z = DD + b.r; } else if (l < b.r) { d.divideScalar(l); b.p.addScaledVector(d, b.r - l); const s = b.v.dot(d); if (s < 0) b.v.addScaledVector(d, -1.4 * s); if (d.y > .7) b.v.z += 2 * dt; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { const a = balls[i], b = balls[j], d = b.p.clone().sub(a.p), l = d.length() || .01, o = a.r + b.r - l; if (o <= 0) continue;
      d.divideScalar(l); a.p.addScaledVector(d, -o / 2); b.p.addScaledVector(d, o / 2); const s = b.v.clone().sub(a.v).dot(d); if (s < 0) { a.v.addScaledVector(d, s * .7); b.v.addScaledVector(d, -s * .7); } }
  }
  const ray = gl && new T.Raycaster();
  function poke() { ray.setFromCamera(ptr.at, sFoot.cam); for (const b of balls) { const c = ray.ray.closestPointToPoint(b.p, new T.Vector3()), d = b.p.clone().sub(c); if (d.length() > b.r + .1) continue;
      const f = ptr.hit ? 1 : .3; b.v.set(b.v.x + ptr.dx * 9 * f + d.x * 3 * f, Math.max(b.v.y, (ptr.hit ? 6.5 : 2.2)), b.v.z + d.z * 3 * f - .4); b.q.set(-3 * f, 0, -ptr.dx * 14 - d.x * 5 * f); } ptr = null; }
  { const c = $('#foot .stage'); let lx = 0; const at = (e, hit) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, dx = clamp(x - lx, -.3, .3); lx = x; if (hit || Math.abs(dx) > .006) ptr = {at: new T.Vector2(x, y), dx: hit ? 0 : dx * 3, hit}; };
    c.onpointermove = e => at(e, false); c.onpointerdown = e => at(e, true); }

  /* ================= page ================= */
  $('#hours').textContent = SITE.hours + '. Then order some.';
  $('#menuBtn').onclick = () => $('#menuBtn').setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
  $('#nav').onclick = () => { $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', false); };
  function onScroll() {
    stack(); pull = soft(clamp((through($('#pizza')) - .1) / .75)); $('#cm').textContent = Math.round(pull * 38);
    let on = ''; for (const s of $$('main>section')) if (s.getBoundingClientRect().top < innerHeight * .45) on = s.id; $$('#nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + on));
  }
  addEventListener('scroll', onScroll, {passive: true}); addEventListener('resize', () => { fitWord(); onScroll(); });
  drawCart(); showMenu(0); drawScale(); showPizza(0); showOffer(0); onScroll();
  const fonts = Promise.race([Promise.all([document.fonts.load('40px Bowlby'), document.fonts.load('16px Figtree')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  Promise.all([fonts, new Promise(r => setTimeout(r, calm ? 0 : 900))]).then(() => { showCombo(0, true); requestAnimationFrame(frame); setTimeout(() => $('#loader').classList.add('off'), 60); });
})();
