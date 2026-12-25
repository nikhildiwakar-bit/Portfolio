/* One state, one camera, and the panels that follow them. */
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], cfg = D.config, levels = D.levels, body = document.body;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), COL = { free: '--free', held: '--held', taken: '--taken' }, WORD = { free: 'Free', held: 'On hold', taken: 'Taken' };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => innerWidth <= 900;
  const all = levels.flatMap((L, i) => L.tables.map(t => Object.assign(t, { status: t.status || 'free', level: i }))), free = L => L.tables.filter(t => t.status === 'free').length;
  const S = { mode: 'home', level: 1, seat: null, table: null, view: 0, t: 75 / 360 };
  let gl = null; // the 3D side; stays null when the device has no WebGL

  if (small() || matchMedia('(hover:none)').matches) $('#intro p').textContent = 'Tap a floor to open it.';

  /* panels */
  $('#lift').innerHTML = levels.map((L, i) => `<button data-level="${i}" aria-pressed="false"><b>${L.key}</b><span>${L.name.replace('The ', '')}</span><small>${free(L)} free</small></button>`).reverse().join('');
  const pick = t => { S.table = t; floorSheet(); gl?.ring(); };
  function floorSheet() {
    const L = levels[S.level], t = S.table, a = 11.2, b = 9, arc = Array.from({ length: 41 }, (_, i) => `${(a * Math.cos(i / 40 * Math.PI)).toFixed(2)},${(-1 + b * Math.sin(i / 40 * Math.PI)).toFixed(2)}`).join(' ');
    $('#floor').innerHTML = `<div class="top"><button class="back" data-home aria-label="Back to the building">←</button><span>${free(L)} of ${L.tables.length} tables free</span></div><h2>${L.name}</h2><p class="sub">${L.where}. ${L.about}</p>
      <svg class="plan" viewBox="-13.4 -8.4 26.8 18.4" role="group" aria-label="Floor plan"><polygon points="-13,-8 13,-8 ${arc.split(' ').map(p => { const [x, y] = p.split(',').map(Number); return `${x * 1.16},${-1 + (y + 1) * 1.16}`; }).join(' ')}" fill="#dfe8d8"/><polygon points="${-a},-7 ${a},-7 ${arc}" fill="#f6f2ea" stroke="#2c2f33" stroke-width=".16"/><path d="M${-a}-7H${a}" stroke="#2c2f33" stroke-width=".5"/>
      ${L.tables.map(q => { const f = `fill="var(${COL[q.status]})" class="${q === t ? 'on' : ''}"`; return `<g class="t" tabindex="0" role="button" data-table="${q.id}" aria-label="Table ${q.id}, ${q.n} seats, ${WORD[q.status]}">${q.long ? `<rect x="${q.x - 4.2}" y="${q.z - .8}" width="8.4" height="1.6" rx=".4" ${f}/>` : `<circle cx="${q.x}" cy="${q.z}" r="${q.n > 4 ? 1.35 : 1.1}" ${f}/>`}<text x="${q.x}" y="${q.z + .26}">${q.id}</text></g>`; }).join('')}</svg>
      <div class="key">${Object.keys(WORD).map(k => `<span><i style="background:var(${COL[k]})"></i>${WORD[k]}</span>`).join('')}</div>
      <div class="pick">${t ? `<b>Table ${t.id}</b><span>${t.n} seats, ${WORD[t.status].toLowerCase()}</span>` : '<span>Choose a table on the plan</span>'}</div>
      <div class="acts"><button class="alt" data-sit>${t ? 'Sit here' : 'Step inside'}</button><button class="go" data-book ${t && t.status !== 'free' ? 'disabled' : ''}>${t && t.status !== 'free' ? 'Not free' : 'Book'}</button></div>`;
  }
  $('#facts').innerHTML = [...cfg.hours, ['Address', cfg.address], ['Phone', cfg.phone]].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('') + (cfg.sample ? '<p class="note">Sample details</p>' : '');
  if (!cfg.sample) $$('[data-sample]').forEach(e => e.remove());
  const dishes = i => { $('.tabs').innerHTML = D.menu.map((m, k) => `<button data-tab="${k}" aria-pressed="${k === i}">${m.name}</button>`).join(''); $('#dishes').innerHTML = D.menu[i].items.map(([n, d, p, v]) => `<li><i class="veg${v ? '' : ' no'}" role="img" aria-label="${v ? 'Vegetarian' : 'Non-vegetarian'}"></i><b>${esc(n)}</b><em>₹${p.toLocaleString('en-IN')}</em><small>${esc(d)}</small></li>`).join(''); };
  dishes(0);

  /* booking */
  const F = $('#form'), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const clock = m => { const h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  $('#f-time').innerHTML = Array.from({ length: 10 }, (_, i) => `<option>${clock(1020 + i * 30)}</option>`).join(''); $('#f-time').value = '7:30 PM';
  $('#f-guests').innerHTML = Array.from({ length: 14 }, (_, i) => `<option>${i + 1}</option>`).join(''); $('#f-guests').value = '2';
  $('#f-table').innerHTML = '<option value="">Any table</option>' + levels.map(L => `<optgroup label="${L.name}">${L.tables.filter(t => t.status === 'free').map(t => `<option value="${t.id}">${t.id}, ${t.n} seats</option>`).join('')}</optgroup>`).join('');
  F.date.min = iso(new Date()); F.date.value = iso(new Date(Date.now() + 864e5));
  try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.d_draft || '{}'))) if (F[k] && !(k === 'date' && v < F.date.min)) F[k].value = v; } catch { }
  const say = () => { const t = all.find(q => q.id === F.table.value), over = t && +F.guests.value > t.n; F.guests.setCustomValidity(over ? `Table ${t.id} seats ${t.n}. Choose a bigger table or "Any table".` : ''); $('#chosen').textContent = t ? `${levels[t.level].name}, table ${t.id}, up to ${t.n} guests` : 'We will find you a good table.'; };
  F.addEventListener('input', () => { say(); try { sessionStorage.d_draft = JSON.stringify(Object.fromEntries(new FormData(F))); } catch { } }); say();
  F.addEventListener('submit', e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(F)), t = all.find(q => q.id === v.table), day = new Date(v.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const text = `Table request, ${cfg.name}\nName: ${v.name}\nPhone: ${v.phone}\n${day}, ${v.time}\nGuests: ${v.guests}\nTable: ${t ? `${t.id}, ${levels[t.level].name}` : 'any'}${v.note ? `\nNote: ${v.note}` : ''}`;
    $('#done').innerHTML = `<h2>${cfg.whatsapp ? 'One more tap' : `Thank you, ${esc(v.name)}`}</h2><p>${esc(day)}, ${esc(v.time)}, ${esc(v.guests)} ${v.guests === '1' ? 'guest' : 'guests'}, ${t ? `table ${t.id} in ${levels[t.level].name}` : 'any table'}.</p>${cfg.whatsapp ? `<p>Send the request on WhatsApp and we will confirm it there.</p><a class="go" target="_blank" rel="noopener" href="https://wa.me/${esc(cfg.whatsapp)}?text=${encodeURIComponent(text)}">Send on WhatsApp</a>` : '<p>This is a preview, so the request was not sent to anyone.</p>'}<button class="alt" data-again>Change something</button>`;
    F.hidden = true; $('#done').hidden = false; try { delete sessionStorage.d_draft; } catch { }
  });

  /* moving between places */
  function show(mode, o = {}) {
    Object.assign(S, { mode, seat: null }, o); body.dataset.mode = mode;
    $('#floor').hidden = mode !== 'level'; $('#visit').hidden = mode !== 'visit'; $('#menu').hidden = mode !== 'menu'; $('#book').hidden = mode !== 'book'; $('#seats').hidden = mode !== 'inside';
    $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === ({ level: 'floors', inside: 'floors' }[mode] || mode)));
    $$('[data-level]').forEach(b => b.setAttribute('aria-pressed', (mode === 'level' || mode === 'inside') && +b.dataset.level === S.level));
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.view === S.view));
    if (mode === 'level') floorSheet();
    if (mode === 'inside') { const L = levels[S.level]; $('#seats').innerHTML = `<button data-level="${S.level}">← ${L.name}</button>` + L.spots.map((s, i) => `<button data-spot="${i}" aria-pressed="${s === S.seat}">${s.name}</button>`).join('') + (S.table && !L.spots.includes(S.seat) ? `<button aria-pressed="true">Table ${S.table.id}</button>` : ''); }
    if (mode === 'book') { F.hidden = false; $('#done').hidden = true; if (S.table?.status === 'free') { F.table.value = S.table.id; if (+F.guests.value > S.table.n) F.guests.value = S.table.n; } say(); }
    gl?.go();
  }
  const open = i => { if (S.level !== i) S.table = null; S.level = i; if (location.hash === '#' + levels[i].id) show('level'); else location.hash = levels[i].id; };
  const route = () => { const h = location.hash.slice(1), i = levels.findIndex(L => L.id === h); if (i >= 0) { if (S.level !== i) S.table = null; show('level', { level: i }); } else if (h === 'floors') { show('level'); } else show(['menu', 'book', 'visit'].includes(h) ? h : 'home'); };
  const sit = seat => show('inside', { seat });
  addEventListener('hashchange', route);
  document.addEventListener('click', e => { const b = e.target.closest('button,a,.t'); if (!b) return; const d = b.dataset;
    if (d.level) open(+d.level); else if (d.table) { const t = all.find(q => q.id === d.table); pick(t); if (b.closest('#labels') && S.mode === 'inside') sit(t); } else if ('sit' in d) sit(S.table || levels[S.level].spots[0]); else if (d.spot) sit(levels[S.level].spots[d.spot]); else if ('book' in d) location.hash = 'book'; else if ('home' in d || 'close' in d) location.hash = 'home'; else if (d.view) show('visit', { view: +d.view }); else if (d.tab) dishes(+d.tab); else if ('again' in d) show('book'); else if (b.hash && b.hash === location.hash) route(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.mode !== 'home') { if (S.mode === 'inside') open(S.level); else location.hash = 'home'; } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.t')) { e.preventDefault(); const id = e.target.dataset.table; pick(all.find(q => q.id === id)); $(`[data-table="${id}"]`).focus(); } });
  const hour = () => { const v = +$('#hour').value; S.t = v / 360; $('#time').textContent = clock(1020 + v); $('#time').style.left = `calc(6px + (100% - 12px) * ${S.t})`; $('#hour').setAttribute('aria-valuetext', clock(1020 + v)); };
  $('#hour').addEventListener('input', hour); hour();

  /* 3D */
  async function start() {
    const rest = n => new Promise(f => { $('#bar').style.transform = `scaleX(${n})`; requestAnimationFrame(() => setTimeout(f)); }); // let the page breathe between steps
    const canvas = $('#view'), lite = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) < 4;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.info.autoReset = true; let pr = Math.min(devicePixelRatio, lite ? 1.25 : 1.5); const V = (x, y, z) => new THREE.Vector3(x, y, z), cam = new THREE.PerspectiveCamera(36, 1, .1, 1500);
    await rest(.05); const T = D.textures(); await rest(.2);
    const world = new D.World(r, T, lite); world.land(); await rest(.3); world.water(); world.trees(); await rest(.45);
    const house = new D.House(world), HL = house.levels; for (let i = 0; i < levels.length; i++) { house.level(levels[i], i); await rest(.55 + i * .08); } house.garden(); await rest(.85); cam.layers.enable(1);
    const orbit = { th: .9, ph: 1.35, r: 84, t: V(0, 8, 0) }, look = { yaw: 0, pitch: 0, fov: 62, p: V(0, 0, 0) }; let goal = { ...orbit, t: orbit.t.clone() }, lim = {}, vel = [0, 0], from = null, k = 1, hot = -1, off = [0, 0], offTo = [0, 0], t = -1, W, H, idle = 0;
    const inside = () => S.mode === 'inside', ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
    const size = () => { W = innerWidth; H = innerHeight; r.setPixelRatio(pr); r.setSize(W, H, false); cam.aspect = W / H; aim(); };
    const aim = () => { const m = small(); offTo = S.mode === 'level' ? (m ? [0, .27] : [.1, 0]) : ['menu', 'book', 'visit'].includes(S.mode) && !m ? [.12, 0] : S.mode === 'visit' ? [0, .22] : m && S.mode === 'home' ? [0, -.01] : [0, 0]; };
    const far = () => Math.max(1, 1.18 / cam.aspect); // stand further back on tall screens
    const G = {
      go() {
        from = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, orb: G.was !== 'inside' && !inside(), th: orbit.th, ph: orbit.ph, r: orbit.r, t: orbit.t.clone() }; k = still ? 1 : 0; vel = [0, 0]; const L = HL[S.level], c = levels[S.level], y = L.base;
        const set = (th, ph, R, t, l) => { while (th - orbit.th > Math.PI) th -= 2 * Math.PI; while (th - orbit.th < -Math.PI) th += 2 * Math.PI; goal = { th, ph, r: R, t }; lim = l; };
        if (S.mode === 'level') set(.35, .72, 34 * Math.max(1, 1.05 / cam.aspect, !small() && W < 1350 ? 1.3 : 1), V(c.dx, y, 0), { ph: [.2, 1.2], r: [15, 70] });
        else if (S.mode === 'visit') { const v = [[.12, 1.5, 48, V(0, 5, 2)], [.1, 1.49, 21, V(0, 3.2, 6)], [1.18, 1.47, 46, V(3, 5.5, 0)]][S.view]; set(v[0], v[1], v[2] * Math.min(far(), 1.25), v[3], { ph: [.9, 1.535], r: [16, 75] }); }
        else if (!inside()) set(.62, 1.49, 56 * Math.min(far(), 1.75), V(0, 9.6, 0), { ph: [.55, 1.52], r: [30, 110] });
        else { const s = S.seat, sp = c.spots.includes(s); let p, q; if (sp) { p = V(...s.at); q = V(...s.look); } else { const o = V(s.x, 0, s.z + 1).normalize(); p = s.long ? V(s.x - 3, 1.45, s.z - 1.2) : V(s.x, 1.45, s.z).addScaledVector(o, -1.75); q = s.long ? V(s.x + 2, .9, s.z + 1) : V(s.x, 1.02, s.z).addScaledVector(o, .9); } look.p.set(p.x + c.dx, y + p.y, p.z); const d = q.sub(p).normalize(); look.yaw = Math.atan2(-d.x, -d.z); look.pitch = Math.asin(d.y); look.fov = W < H ? 78 : 62; }
        G.was = S.mode; aim(); G.labels(); G.ring(); hot = -1; $('#flag').hidden = true;
      },
      ring() { HL.forEach((l, i) => { const t = S.table, on = S.mode === 'level' && i === S.level && t; l.ring.visible = !!on; if (on) { l.ring.position.set(t.x, .8, t.z); l.ring.scale.set(t.long ? 4.7 : t.r + .12, 1, t.long ? 1 : t.r + .12); } }); },
      labels() { const L = levels[S.level], y = HL[S.level].base; G.pins = S.mode === 'level' ? L.tables.map(t => [t, `<button data-table="${t.id}"><i class="dot" style="background:var(${COL[t.status]})"></i>${t.id}</button>`, V(t.x + L.dx, y + 1.5, t.z)]) : inside() ? L.spots.map((s, i) => [s, `<button data-spot="${i}">${s.name}</button>`, V(s.at[0] + L.dx, y + 1.5, s.at[2])]).filter(p => p[0] !== S.seat) : []; $('#labels').innerHTML = G.pins.map(p => p[1]).join(''); G.els = [...$('#labels').children]; }
    };
    /* pointer */
    const P = new Map(), ray = new THREE.Raycaster(), hits = HL.map(l => l.hit); let moved = 0, pinch = 0;
    const under = e => { const x = e.clientX, y = e.clientY; ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const h = ray.intersectObjects(hits)[0]; return h ? h.object.userData.i : -1; };
    const turn = (dx, dy) => { if (inside()) { look.yaw += dx * look.fov / H * .0175; look.pitch = THREE.MathUtils.clamp(look.pitch + dy * look.fov / H * .0175, -1.1, 1.1); } else { goal.th -= dx * .005; goal.ph = THREE.MathUtils.clamp(goal.ph - dy * .004, ...lim.ph); } idle = 0; };
    const zoom = f => { if (inside()) look.fov = THREE.MathUtils.clamp(look.fov * f, 30, 82); else goal.r = THREE.MathUtils.clamp(goal.r * f, ...lim.r); };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = P.size > 1 ? 99 : 0; pinch = 0; vel = [0, 0]; });
    canvas.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) { hot = S.mode === 'home' && e.pointerType === 'mouse' && k >= 1 ? under(e) : -1; canvas.style.cursor = hot >= 0 ? 'pointer' : ''; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (P.size === 1) { if (moved > 5) { turn(dx, dy); vel = [dx, dy]; } } else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; } });
    const up = e => { if (P.delete(e.pointerId) && moved <= 5 && e.type === 'pointerup' && S.mode === 'home') { const i = under(e); if (i >= 0) open(i); } pinch = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!P.size) hot = -1; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 60) * .0012)); }, { passive: false });
    canvas.addEventListener('keydown', e => { const d = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key]; if (d) { e.preventDefault(); turn(...d); } if (e.key === '+' || e.key === '=') zoom(.92); if (e.key === '-') zoom(1.08); });
    for (const [n, on] of [['pointerover', 1], ['pointerout', 0], ['focusin', 1], ['focusout', 0]]) $('#lift').addEventListener(n, e => { const b = e.target.closest('button'); hot = on && b && S.mode === 'home' ? +b.dataset.level : -1; });
    addEventListener('resize', () => { size(); wet = 0; });

    const v = V(0, 0, 0), q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'); const seenAt = new THREE.Matrix4(), took = []; let last = performance.now(), n = 0, dirty = true, envAt = -1, every = 1, wet = 0, saver = false, calm = 0, hotWas = -1;
    const save = () => { saver = true; pr = .5; world.tufts.visible = false; world.far.count = Math.floor(world.far.count / 2); size(); }; // for machines without a graphics chip
    const put = (el, x, y) => { el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`; };
    function frame(now) {
      const raw = (now - last) / 1000, dt = Math.min(raw, saver ? .3 : .1); last = now; const s = now / 1000; n++;
      // light glides to the chosen hour
      const nt = t < 0 || still ? S.t : Math.abs(S.t - t) < .002 ? S.t : t + (S.t - t) * Math.min(1, dt * 5); if (nt !== t) { const full = envAt < 0 || nt === S.t || n % 12 === 0; world.hour(nt, full); house.light(world.lamps); dirty = true; wet = 0; if (full) envAt = nt; } t = nt;
      // floors above lift away
      HL.forEach((l, i) => { const to = S.mode === 'level' && i > S.level ? 1 : 0; if (l.lift !== to) { l.lift = still ? to : to ? Math.min(1, l.lift + dt * .9) : Math.max(0, l.lift - dt * 1.1); l.g.position.y = l.base + ease(l.lift) * (34 + i * 5); l.g.visible = l.lift < .98; dirty = true; wet = 0; } });
      const busy = HL.some(l => l.lift > 0 && l.lift < 1) || t !== S.t; if (dirty && (!busy || n % 8 === 0)) { r.shadowMap.needsUpdate = true; dirty = busy; }
      // draw only what can be seen from here
      const near = S.mode === 'level' || inside(); HL.forEach((l, i) => { l.detail.visible = near && i === S.level; if (l.lift < .98) l.g.visible = !(inside() && k >= 1 && Math.abs(i - S.level) > 1); });
      if (!P.size && (Math.abs(vel[0]) + Math.abs(vel[1]) > .05)) { turn(vel[0], vel[1]); vel = vel.map(a => a * Math.exp(-dt * 5)); }
      idle += dt; if (!still && !saver && S.mode === 'home' && idle > 6 && hot < 0) goal.th += dt * .025;
      // camera
      k = Math.min(1, k + dt / 1.9); const e = ease(k), m = THREE.MathUtils.lerp;
      if (!inside()) { if (from?.orb && k < 1) { orbit.th = m(from.th, goal.th, e); orbit.ph = m(from.ph, goal.ph, e); orbit.r = m(from.r, goal.r, e); orbit.t.lerpVectors(from.t, goal.t, e); } else { const d = from && !from.orb && k < 1 ? 1 : 1 - Math.exp(-dt * 9); orbit.th += (goal.th - orbit.th) * d; orbit.ph += (goal.ph - orbit.ph) * d; orbit.r += (goal.r - orbit.r) * d; orbit.t.lerp(goal.t, d); }
        v.setFromSphericalCoords(orbit.r, orbit.ph, orbit.th).add(orbit.t); v.y = Math.max(v.y, .9); cam.position.copy(v); cam.lookAt(orbit.t); cam.fov = 36; } else { cam.position.copy(look.p); cam.quaternion.setFromEuler(E.set(look.pitch, look.yaw, 0)); cam.fov = look.fov; }
      if (from && !from.orb && k < 1) { cam.position.lerpVectors(from.p, cam.position.clone(), e); q.copy(cam.quaternion); cam.quaternion.slerpQuaternions(from.q, q, e); cam.fov = m(from.fov, cam.fov, e); }
      const w = still ? 1 : 1 - Math.exp(-dt * 4); off = off.map((a, i) => a + (offTo[i] - a) * w); cam.setViewOffset(W, H, off[0] * W, off[1] * H, W, H); cam.updateMatrixWorld();
      house.tick(still ? 0 : s, dt, S.mode === 'home' ? hot : -1); world.waterU.t.value = still ? 0 : s;
      // the mirror in the water is drawn again only when something moved
      const moving = !seenAt.equals(cam.matrixWorld); if (moving) { seenAt.copy(cam.matrixWorld); wet = 0; } const idleNow = !moving && !busy && wet > 0 && hot === hotWas && !HL.some(l => l.hot > .01 && l.hot < .99); hotWas = hot;
      if (!wet && (saver ? !moving : n % (inside() ? 4 : every) === 0)) { world.reflect(cam); if (!moving) wet = 1; }
      if (!saver || !idleNow) { if (saver && pr !== .5) { pr = .5; size(); } r.render(world.scene, cam); calm = 0; }
      else if ((calm += raw) > .3 && pr !== 1) { pr = 1; size(); world.reflect(cam); r.render(world.scene, cam); } // one sharp picture once things are still
      // labels
      G.els.forEach((el, i) => { v.copy(G.pins[i][2]).project(cam); const on = v.z < 1 && k > .85 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; el.style.visibility = on ? '' : 'hidden'; if (on) put(el, (v.x + 1) / 2 * W, (1 - v.y) / 2 * H); });
      const flag = $('#flag'); if (hot >= 0 && S.mode === 'home') { const L = levels[hot]; if (flag.dataset.i !== String(hot) || flag.hidden) { flag.hidden = false; flag.dataset.i = hot; flag.innerHTML = `<b>${L.name}</b>${L.where}, ${free(L)} tables free`; } const a = orbit.th; v.set(L.dx + Math.cos(a) * 14, HL[hot].base + 2, -Math.sin(a) * 14).project(cam); put(flag, Math.min(W - 120, (v.x + 1) / 2 * W + 90), (1 - v.y) / 2 * H); } else flag.hidden = true;
      // lower the resolution when the device cannot keep up
      if (!saver && n > 8 && !document.hidden) { took.push(raw); if (took.length === (raw > .06 ? 8 : 24) || took.length > 24) { const mid = took.sort((a, b) => a - b)[took.length >> 1]; took.length = 0; if (mid > .045 && every > 1 && !saver) save(); else if (mid > .021 && !saver) { if (every < 3) every++; if (pr > .6) { pr = Math.max(.6, pr * (mid > .045 ? .65 : .85)); size(); } } } }
      requestAnimationFrame(frame);
    }
    G.els = []; G.pins = []; size(); G.debug = { r, orbit, world, get saver() { return saver; } };
    // prepare every shader and upload every shape before the curtain opens
    world.hour(S.t, true); house.light(world.lamps); t = envAt = S.t; cam.position.set(50, 18, 70); cam.lookAt(0, 8, 0); cam.updateMatrixWorld(); await r.compileAsync(world.scene, cam); await rest(.9); r.setRenderTarget(world.mirror); const mirrored = r.compileAsync(world.scene, cam); r.setRenderTarget(null); await mirrored; await rest(.95);
    r.shadowMap.needsUpdate = true; r.render(world.scene, cam); await rest(.98); world.reflect(cam); await rest(1);
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());
    setTimeout(() => { last = performance.now(); requestAnimationFrame(frame); }, 30); return G;
  }
  const boot = async () => { try { gl = await start(); } catch (e) { console.error(e); body.classList.add('nogl'); } D.gl = gl; route(); body.classList.add('ready'); };
  // paint the logo first, then build the scene; the sign needs the font
  Promise.race([document.fonts?.load('700 40px "Albert Sans"'), new Promise(f => setTimeout(f, 1500))]).catch(() => { }).then(() => setTimeout(boot, 60));
}
