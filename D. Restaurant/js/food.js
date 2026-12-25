/* All food is modelled in code: no photos, no downloaded models. */
const Food = (() => {
  const T = THREE, C = h => new T.Color(h), PI = Math.PI;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Smooth value noise, roughly -1..1
  const hash = (x, y, z) => { const n = Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453; return n-Math.floor(n); };
  function wob(x, y, z) {
    x += 40; y += 40; z += 40; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), e = t => t*t*(3-2*t), a = e(x-X), b = e(y-Y), c = e(z-Z), l = (p,q,t) => p+(q-p)*t, h = (i,j,k) => hash(X+i,Y+j,Z+k);
    return (l(l(l(h(0,0,0),h(1,0,0),a),l(h(0,1,0),h(1,1,0),a),b), l(l(h(0,0,1),h(1,0,1),a),l(h(0,1,1),h(1,1,1),a),b), c)-.5)*1.7;
  }
  const mix = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));

  const mat = (color, rough = .6, extra = {}) => new T.MeshPhysicalMaterial({color, roughness: rough, envMapIntensity: 1, ...extra});
  const vmat = (rough, extra) => mat('#ffffff', rough, {vertexColors: true, ...extra});
  function mesh(geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
  }
  function group(...kids) { const g = new T.Group(); kids.flat().forEach(k => g.add(k)); return g; }

  // Move and paint every vertex, then rebuild the normals.
  function shape(geo, move, paint) {
    const p = geo.attributes.position, v = new T.Vector3(), col = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const c = paint && paint(v);
      if (move) { move(v); p.setXYZ(i, v.x, v.y, v.z); }
      if (c) col.push(c.r, c.g, c.b);
    }
    if (paint) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const lathe = (pts, seg = 72) => {
    const curve = new T.SplineCurve(pts.map(p => new T.Vector2(...p)));
    return new T.LatheGeometry(curve.getPoints(48).map(p => { p.x = Math.max(p.x, .0001); return p; }), seg).rotateY(PI);
  };
  // Surface over radius and angle: at(u 0..1, angle) returns [r, y]
  function disc(nu, na, a0, a1, at, paint) {
    const pos = [], col = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= na; j++) {
      const a = a0 + (a1 - a0) * j / na, [r, y] = at(i / nu, a), v = new T.Vector3(Math.cos(a)*r, y, -Math.sin(a)*r);
      pos.push(v.x, v.y, v.z); const c = paint(v, i / nu, a); col.push(c.r, c.g, c.b);
      if (i < nu && j < na) { const k = i*(na+1)+j; idx.push(k, k+na+1, k+1, k+1, k+na+1, k+na+2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  /* ---------- burger layers: [builder, height it adds] ---------- */
  const L = {
    heel: [() => mesh(shape(lathe([[0,0],[1.1,0],[1.33,.1],[1.36,.24],[1.28,.36],[0,.36]]),
      v => { v.y += .02*wob(v.x*3,0,v.z*3); }, v => v.y > .33 ? mix('#f6d99a','#d99a4a',Math.hypot(v.x,v.z)-.5) : mix('#c9772a','#e6a550',v.y*2.6)), vmat(.62)), .35],
    chutney: [() => sauce('#4f8f1f', 1.28), .05],
    mayo: [() => sauce('#fff3d6', 1.25), .05],
    tikki: [() => mesh(shape(lathe([[0,0],[1.15,0],[1.36,.09],[1.38,.22],[1.2,.36],[0,.37]],110),
      v => { const n = wob(v.x*9,v.y*9,v.z*9)*.035 + wob(v.x*3,v.y*2,v.z*3)*.03; v.x *= 1+n; v.z *= 1+n; v.y += n*.6; },
      v => mix('#8a3f0d','#dc8a26',.5+wob(v.x*8,v.y*11,v.z*8)*.75)), vmat(.78)), .35],
    cheese: [() => { const m = mesh(shape(new T.BoxGeometry(2.45,.05,2.45,24,1,24),
      v => { const r = Math.hypot(v.x,v.z), d = Math.max(0,r-1.2); v.y -= d*d*1.1 + d*.3; v.x *= 1-d*.1; v.z *= 1-d*.1; }),
      mat('#ffae12',.36,{clearcoat:.35})); m.rotation.y = .55; return group(m); }, .055],
    paneer: [() => {
      const g = shape(new T.RoundedBoxGeometry(2.2,.36,2.2,8,.1), v => { const n = wob(v.x*4,v.y*4,v.z*4)*.02; v.x += n; v.y += n; },
        v => { const s = Math.abs(Math.sin((v.x+v.z)*3.6)); return s > .93 && v.y > .1 ? C('#7a3a10') : mix('#fbeccb','#e9a94c',.25+wob(v.x*4,v.y*5,v.z*4)*.5+(v.y>.15?.3:0)); });
      const m = mesh(g, vmat(.55), 0, .18); m.rotation.y = .2; return group(m); }, .35],
    onion: [() => group([0,1,2,3,4].map(i => { const a = i*1.257, m = mesh(new T.TorusGeometry(.42,.06,10,40), mat(i%2?'#b0387a':'#f0d6e6',.3,{clearcoat:.5}), Math.cos(a)*.78, .06, Math.sin(a)*.78);
      m.rotation.set(PI/2+.06, .05*i, 0); return m; })), .12],
    tomato: [() => group([0,1,2,3].map(i => { const a = i*1.57+.75, m = tomato(.64); m.position.set(Math.cos(a)*.7,.07+(i%2)*.03,Math.sin(a)*.7); m.rotation.z = .04; return m; })), .17],
    lettuce: [() => mesh(disc(14,200,0,PI*2,(u,a) => { const e = u**3; return [u*1.6+e*.05*Math.sin(13*a), .07+e*(.13*Math.sin(11*a)+.07*Math.sin(27*a+1)-.12)]; },
      (v,u,a) => mix('#c3e06a','#2f7d12',u*1.1-.1+.12*Math.sin(27*a))), vmat(.5,{side:T.DoubleSide})), .13],
    crown: [crown, 1.05]
  };
  function sauce(color, r) {
    return mesh(disc(8,120,0,PI*2,(u,a) => [u*(r+.07*Math.sin(5*a)+.05*Math.sin(9*a+1)), .06-u**6*.09], () => C('#fff')), mat(color,.22,{vertexColors:true,clearcoat:.7,side:T.DoubleSide}));
  }
  let tomTex;
  function tomato(r) {
    tomTex = tomTex || canvasTex(256,256,(x,w) => {
      x.fillStyle = '#d92816'; x.fillRect(0,0,w,w); x.translate(128,128);
      for (let i = 0; i < 6; i++) { x.rotate(PI/3); x.fillStyle = '#f2673a'; x.beginPath(); x.ellipse(66,0,36,24,0,0,7); x.fill();
        x.fillStyle = '#ffd98a'; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(44+k%3*20,k<3?-9:9,5,3,.4,0,7); x.fill(); } }
      x.fillStyle = '#f59a78'; x.beginPath(); x.arc(0,0,20,0,7); x.fill(); });
    const face = mat('#fff',.25,{map:tomTex,clearcoat:.6});
    return mesh(new T.CylinderGeometry(r,r,.1,48), [mat('#c91d10',.25,{clearcoat:.6}), face, face]);
  }
  function crown() {
    const pts = [[0,0],[1.2,0],[1.4,.1],[1.42,.32],[1.24,.7],[.75,.98],[0,1.06]];
    const bun = mesh(shape(lathe(pts,96), v => { v.y += .02*wob(v.x*2.5,0,v.z*2.5); },
      v => v.y < .03 ? C('#f3d08c') : mix('#e09a40','#95400a',v.y*1.15+wob(v.x*2,v.y,v.z*2)*.14)), vmat(.4,{clearcoat:.35,clearcoatRoughness:.35}));
    const n = 130, seeds = new T.InstancedMesh(new T.SphereGeometry(.05,10,8), mat('#fff0c9',.5), n), o = new T.Object3D();
    const curve = new T.SplineCurve(pts.map(p => new T.Vector2(...p)));
    seed = 11;
    for (let i = 0; i < n; i++) {
      const t = 1 - Math.sqrt(rnd())*.44, p = curve.getPoint(t), q = curve.getPoint(t-.01), a = rnd()*PI*2;
      const nrm = new T.Vector2(q.y-p.y, p.x-q.x).normalize(); if (nrm.y < 0) nrm.negate();
      const d = new T.Vector3(Math.sin(a)*nrm.x, nrm.y, Math.cos(a)*nrm.x);
      o.position.set(Math.sin(a)*p.x, p.y, Math.cos(a)*p.x);
      o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), d); o.rotateY(rnd()*6); o.scale.set(.75,.55,1.35); o.updateMatrix(); seeds.setMatrixAt(i,o.matrix);
    }
    seeds.castShadow = true; return group(bun, seeds);
  }
  // Returns the burger and its layers, so the stacking section can drop them one by one.
  function burger(list) {
    let y = 0; const g = new T.Group();
    for (const k of list) { const m = L[k][0](); m.position.y += y; m.userData.y = m.position.y; g.add(m); y += L[k][1]; }
    return g;
  }

  /* ---------- sides ---------- */
  function logo(x, cx, cy, s, ink) {
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${s}px Bowlby`; x.fillText('D', cx, cy);
  }
  function tub(color, stripe, r0, r1, h) {
    const tex = canvasTex(1024,256,(x,w,hh) => { x.fillStyle = color; x.fillRect(0,0,w,hh);
      x.fillStyle = stripe; for (let i = 0; i < 16; i++) if (i%2) x.fillRect(i*64,0,64,hh);
      for (const c of [256,768]) { x.fillStyle = '#fff0d4'; x.beginPath(); x.arc(c,128,92,0,7); x.fill(); logo(x,c,134,130,'#a9143c'); } });
    const m = mesh(new T.CylinderGeometry(r1,r0,h,64,1,true).rotateY(PI/2), mat('#fff',.55,{map:tex,side:T.DoubleSide}), 0, h/2);
    const rim = mesh(new T.TorusGeometry(r1,.035,10,64).rotateX(PI/2), mat('#fff0d4',.5), 0, h);
    const base = mesh(new T.CircleGeometry(r0,40).rotateX(-PI/2), mat('#c98b4a',.8), 0, .02);
    return group(m, rim, base);
  }
  function fries() {
    const g = tub('#a9143c','#a9143c',.62,.86,1.15); seed = 5;
    const cols = ['#f5b83d','#eaa02a','#ffcb58','#d98a1e'].map(c => mat(c,.55));
    for (let i = 0; i < 46; i++) {
      const a = rnd()*6.28, r = Math.sqrt(rnd())*.62, l = 1.15+rnd()*.65;
      const m = mesh(new T.RoundedBoxGeometry(.15,l,.15,2,.035), cols[i%4], Math.cos(a)*r, 1.1+rnd()*.22+(.62-r)*.45, Math.sin(a)*r);
      m.rotation.set(Math.sin(a)*r*.5+(rnd()-.5)*.25, rnd()*3, -Math.cos(a)*r*.5+(rnd()-.5)*.25); g.add(m);
    }
    return g;
  }
  function crumbBall(r, s) {
    return mesh(shape(new T.IcosahedronGeometry(r,14), v => { const n = 1+wob(v.x*14+s,v.y*14,v.z*14)*.05+wob(v.x*4+s,v.y*4,v.z*4)*.12; v.multiplyScalar(n); v.y *= .85; },
      v => mix('#8a3d08','#ec9a2c',.6+wob(v.x*17+s,v.y*17,v.z*17)*.8)), vmat(.8));
  }
  function nuggets() {
    const g = tub('#fff0d4','#e2521a',.8,1.08,1.5); seed = 9;
    const protos = [0,1,2].map(i => crumbBall(.36,i*5));
    [[0,1.95,0]].concat([...Array(6)].map((_,i) => [Math.cos(i*1.047)*.62,1.62,Math.sin(i*1.047)*.62]), [...Array(3)].map((_,i) => [Math.cos(i*2.1+.6)*.34,1.98,Math.sin(i*2.1+.6)*.34]))
      .forEach((p,i) => { const m = protos[i%3].clone(); m.position.set(...p); m.rotation.set(rnd()*6,rnd()*6,rnd()*6); g.add(m); });
    return g;
  }
  function samosa() {
    const one = () => mesh(shape(new T.SphereGeometry(.8,64,48), v => {
      const t = Math.min(1,Math.max(0,(v.y+.8)/1.6)), a = Math.atan2(v.z,v.x), k = Math.cos(PI/3)/Math.cos(((a+PI*2)%(PI*2/3))-PI/3);
      const r = (1-t)**.75*(.55+.45*k*1.5)*1.05*Math.min(1,t*9+.35), n = 1+wob(v.x*7,v.y*7,v.z*7)*.035;
      v.set(Math.cos(a)*r*n, t*1.35, Math.sin(a)*r*n); },
      v => mix('#b5651a','#efb255',.5+wob(v.x*6,v.y*8,v.z*6)*.7)), vmat(.6,{clearcoat:.15}));
    const a = one(), b = one(); a.position.set(-.62,.1,0); b.position.set(.62,.1,.15); b.rotation.y = .9;
    return group(plate(1.75), a, b);
  }
  function plate(r) { return mesh(lathe([[0,.02],[r*.6,.03],[r*.85,.09],[r,.19],[r*.97,.2],[r*.8,.13],[r*.6,.08],[0,.08]]), mat('#fff6e6',.25,{clearcoat:.6,side:T.DoubleSide})); }
  function dips() {
    return group([['#5c9a22',-.72,.25],['#6b2110',.72,.25],['#fff0cf',0,-.75]].map(([c,x,z]) => {
      const cup = mesh(lathe([[0,0],[.42,0],[.5,.2],[.6,.5],[.56,.5],[.46,.3]]), mat('#cfd3d6',.25,{metalness:.9,side:T.DoubleSide}));
      const s = mesh(disc(12,48,0,PI*2,(u,a) => [u*.55,.4+.04*Math.sin(u*11+a)], () => C('#fff')), mat(c,.2,{vertexColors:true,clearcoat:.8,side:T.DoubleSide}));
      const g = group(cup,s); g.position.set(x,0,z); return g; }));
  }
  function can(bg, band, label) {
    const tex = canvasTex(1024,512,(x,w,h) => { x.fillStyle = bg; x.fillRect(0,0,w,h); x.fillStyle = band;
      x.beginPath(); x.moveTo(0,400); for (let i = 0; i <= w; i += 8) x.lineTo(i,385+22*Math.sin(i/w*PI*4)); x.lineTo(w,h); x.lineTo(0,h); x.fill();
      for (const c of [256,768]) { logo(x,c,185,290,'#fff0d4'); x.font = '64px Bowlby'; x.fillText(label,c,462); } });
    const metal = mat('#d5d9dc',.22,{metalness:.95,side:T.DoubleSide});
    return group(mesh(new T.CylinderGeometry(.62,.62,1.75,64,1,true).rotateY(PI/2), mat('#fff',.3,{map:tex,metalness:.25,clearcoat:.5}), 0, 1.08),
      mesh(lathe([[0,.06],[.42,.06],[.5,0],[.62,.2]]), metal), mesh(lathe([[.62,1.95],[.53,2.13],[.5,2.13],[.48,2.05],[0,2.05]]), metal),
      mesh(new T.TorusGeometry(.12,.03,8,24).rotateX(PI/2).scale(1,1,1.4), metal, 0, 2.08, .1));
  }
  function donut(glaze, nuts) {
    const g = group(mesh(shape(new T.TorusGeometry(.72,.42,32,72).rotateX(PI/2), v => { v.y *= .88; }, v => mix('#c47a2c','#efc078',1-Math.abs(v.y+.02)*4)), vmat(.65), 0, .37));
    g.add(mesh(shape(new T.TorusGeometry(.72,.435,32,96).rotateX(PI/2), v => {
      const a = Math.atan2(v.z,v.x), cut = .04+.07*Math.sin(a*7)+.04*Math.sin(a*11); if (v.y < cut) { v.y = cut-.02; const r = Math.hypot(v.x,v.z), k = (r+(.72-r)*.12)/r; v.x *= k; v.z *= k; } v.y *= .9; }),
      mat(glaze,.18,{clearcoat:.9}), 0, .37));
    seed = 21; const cols = nuts ? ['#7fa03a','#a8bf55','#c9551a'] : ['#ff6f61','#ffd23f','#7bdff2','#fff'];
    const ms = cols.map(c => mat(c,.5)), geo = nuts ? new T.IcosahedronGeometry(.05) : new T.CapsuleGeometry(.024,.09,4,8);
    for (let i = 0; i < 64; i++) { const a = rnd()*6.28, b = PI/2+(rnd()-.5)*1.9, r = .72+Math.cos(b)*.43;
      const m = mesh(geo, ms[i%ms.length], Math.cos(a)*r, .37+Math.sin(b)*.395, Math.sin(a)*r); m.rotation.set(PI/2+(rnd()-.5)*.5,0,rnd()*6); g.add(m); }
    return g;
  }

  /* ---------- pizza: eight separate slices so one can be pulled ---------- */
  const N = 8, STEP = PI*2/N;
  function slice(kind, i) {
    const a0 = -PI/2 - STEP/2 + i*STEP, a1 = a0+STEP, g = new T.Group(); seed = 31+i*17;
    const side = shape(new T.ExtrudeGeometry(new T.Shape().moveTo(0,0).absarc(0,0,2.3,a0,a1,false).lineTo(0,0), {depth:.13,bevelEnabled:false}).rotateX(-PI/2), null, () => C('#e8b566'));
    g.add(mesh(side, vmat(.8)));
    g.add(mesh(disc(4,14,a0,a1,(u) => [u*2.2,.145], () => C('#b8260e')), vmat(.4)));
    g.add(mesh(disc(26,18,a0,a1,(u,a) => { const r = u*(2.08+.04*Math.sin(a*23)), x = Math.cos(a)*r, z = Math.sin(a)*r; return [r,.17+wob(x*4,0,z*4)*.022-(u>.97?.02:0)]; },
      v => { const n = wob(v.x*5.2,2,v.z*5.2)+wob(v.x*11,1,v.z*9)*.4; return n > .52 ? mix('#f2a532','#a8520f',(n-.52)*2.4) : mix('#ffe04a','#f0a512',.4+n*.6); }), vmat(.34,{clearcoat:.4})));
    g.add(mesh(shape(new T.TorusGeometry(2.27,.2,18,22,STEP).rotateZ(a0).rotateX(-PI/2), v => { const n = 1+wob(v.x*4,v.y*5,v.z*4)*.022; v.x *= n; v.z *= n; v.y = v.y*.95+.17; },
      v => mix('#e3a148','#7a3208',(v.y-.08)*1.7+wob(v.x*4,v.y*4,v.z*4)*.6)), vmat(.68)));
    const put = (r, t) => { const a = a0+STEP*t; return [Math.cos(a)*r,-Math.sin(a)*r]; };
    const spots = [[.75,.5],[1.2,.28],[1.28,.74],[1.72,.16],[1.7,.5],[1.75,.84]];
    spots.forEach(([r,t],k) => { const [x,z] = put(r+rnd()*.08,t); let m;
      if (kind === 'tandoori') {
        m = k%2 ? mesh(new T.TorusGeometry(.2,.032,8,28,4.4), mat('#a62f6e',.35), x,.21,z)
          : mesh(shape(new T.RoundedBoxGeometry(.34,.24,.34,4,.06), null, v => mix('#8a2f08','#f08a2a',.55+wob(v.x*12+k,v.y*9,v.z*12)*.8)), vmat(.55), x,.27,z);
        m.rotation.set(k%2?PI/2:0, k%2?0:rnd()*3, k%2?rnd()*6:0);
      } else if (kind === 'corn') {
        if (k%2) { m = mesh(shape(new T.TorusGeometry(.2,.04,8,36), v => { const a = Math.atan2(v.y,v.x), q = 1+.14*Math.cos(a*4); v.x *= q; v.y *= q; }), mat('#3c8a22',.35), x,.21,z); m.rotation.x = PI/2; }
        else { m = group([...Array(7)].map(() => { const c = mesh(new T.SphereGeometry(.068,10,8), mat('#ffd21f',.35), (rnd()-.5)*.46,0,(rnd()-.5)*.46); c.scale.set(1,.8,1.25); c.rotation.y = rnd()*3; return c; })); m.position.set(x,.22,z); }
      } else if (k%2) m = Object.assign(tomato(.25)), m.position.set(x,.19,z);
      else m = leaf(.42,'#2f7a1e'), m.position.set(x,.22,z), m.rotation.y = rnd()*6;
      g.add(m); });
    if (kind === 'tandoori') for (let k = 0; k < 5; k++) { const [x,z] = put(.6+rnd()*1.2,.2+rnd()*.6), m = leaf(.16,'#3f8f2a'); m.position.set(x,.23,z); m.rotation.y = rnd()*6; g.add(m); }
    return g;
  }
  function leaf(l, color) {
    const s = new T.Shape().moveTo(0,0).quadraticCurveTo(l*.42,l*.4,0,l).quadraticCurveTo(-l*.42,l*.4,0,0);
    const m = mesh(new T.ShapeGeometry(s,8).rotateX(-PI/2), mat(color,.5,{side:T.DoubleSide})); m.rotation.x = .12; return group(m);
  }
  function pizza(kind) { const g = new T.Group(); for (let i = 0; i < N; i++) g.add(slice(kind,i)); return g; }

  const build = {
    special: () => burger(LAYERS.map(l => l[0])),
    single: () => burger(['heel','mayo','tikki','onion','tomato','crown']),
    paneer: () => burger(['heel','chutney','paneer','cheese','onion','paneer','cheese','lettuce','crown']),
    garden: () => burger(['heel','chutney','lettuce','cheese','tomato','onion','lettuce','crown']),
    fries, samosa, nuggets, dips,
    tandoori: () => pizza('tandoori'), corn: () => pizza('corn'), marg: () => pizza('marg'),
    slice: () => { const s = slice('tandoori',0); s.position.z = -1.2; return group(s); },
    cola: () => can('#a9143c','#f5a800','COLA'), lime: () => can('#0d6547','#f7c948','LIME'),
    donut: () => donut('#3b1510',false), kesar: () => donut('#f7a81b',true)
  };
  const cache = {};
  // A food scaled so that its largest side equals `size`, standing on y = 0.
  function make(id, size) {
    if (!cache[id]) { const o = build[id](), b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()); cache[id] = {o, max: Math.max(s.x,s.y,s.z), h: s.y, base: b.min.y}; }
    const {o, max, h, base} = cache[id], k = size ? size/max : 1, c = o.clone(); c.scale.setScalar(k); c.position.y = -base*k;
    const g = group(c); g.userData = {h: h*k, r: size ? size/2 : max/2}; return g;
  }
  return {make, burger, pizza, mesh, group, mat, lathe, canvasTex, logo, STEP};
})();
