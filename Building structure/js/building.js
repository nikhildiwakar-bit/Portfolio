/* The house. Seen from above, every floor is a letter D: a flat stone back and a round glass front. */
{
  const { rnd } = D, C = c => new THREE.Color(c), PI = Math.PI, H = 4.4, BACK = -7, CZ = -1;
  D.FLOOR = H; D.BACK = BACK; D.CZ = CZ;
  const SIZE = [[11.4, 9.2, 0], [11.4, 9.2, 1.7], [10.6, 8.6, -1.7], [10.8, 8.4, .5]]; // half width, depth, sideways step
  const arc = (a, b, n = 40, out = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI; return [(a + out) * Math.cos(t), CZ + (b + out) * Math.sin(t), t]; });
  const dShape = (a, b, back) => { const s = new THREE.Shape(); s.moveTo(-a, back); s.lineTo(a, back); arc(a, b, 56).forEach(([x, z]) => s.lineTo(x, z)); s.closePath(); return s; };
  const plate = (shape, h, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }).translate(0, 0, bevel).rotateX(PI / 2); // top at y = 0
  const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const [p, q] = s[i >> 2]; u.setXY(i, u.getX(i) * p, u.getY(i) * q); } return g; };
  const soft = (w, h, d, r = .06, k = 5) => { const g = new THREE.BoxGeometry(w, h, d, k, k, k), p = g.attributes.position, n = g.attributes.normal, f = (v, H) => { const i = Math.round((v / H + .5) * k); return k === 3 ? [-H / 2, -H / 2 + r, H / 2 - r, H / 2][i] : [-H / 2, -H / 2 + r * .3, -H / 2 + r, H / 2 - r, H / 2 - r * .3, H / 2][i]; }, v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.set(f(p.getX(i), w), f(p.getY(i), h), f(p.getZ(i), d)); q.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r)); v.sub(q); if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); } return g; };
  const cyl = (r, R, h, n = 20, open = false) => new THREE.CylinderGeometry(r, R, h, n, 1, open);
  const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
  const beam = (ax, ay, az, bx, by, bz, r) => { const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.add(b).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
  const ribbon = (pts, y0, y1) => { const P = [], N = [], U = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L; for (const [x, z, y, u] of [[ax, az, y0, 0], [ax, az, y1, 0], [bx, bz, y0, 1], [bx, bz, y0, 1], [ax, az, y1, 0], [bx, bz, y1, 1]]) { P.push(x, y, z); N.push(nx, 0, nz); U.push(u, y); } } const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; };

  D.House = class {
    constructor(world) {
      this.world = world; const T = world.T, S = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
      this.mats = {
        oak: S({ map: T.oak, roughness: .55 }), walnut: S({ map: T.walnut, roughness: .5 }), stone: S({ map: T.stone, bumpMap: T.stoneB, bumpScale: 6, roughness: .95 }), paving: S({ map: T.paving, roughness: .8 }),
        plaster: S({ color: '#e4dccd', roughness: .9 }), paint: S({ roughness: .55 }), gloss: S({ roughness: .14 }), cloth: S({ map: T.weave, roughness: .95 }), metal: S({ metalness: 1, roughness: .3 }), dark: S({ side: THREE.DoubleSide, color: '#2b2521', roughness: .5, metalness: .4 }),
        leaf: world.matte({ vertexColors: true, map: T.leaf, alphaTest: .4, side: THREE.DoubleSide }),
        glass: S({ color: '#9fb6bd', roughness: .04, metalness: .85, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }),
        clear: S({ color: '#ffffff', roughness: .05, transparent: true, opacity: .35, depthWrite: false }),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), lit: new THREE.MeshBasicMaterial({ vertexColors: true }),
        blob: new THREE.MeshBasicMaterial({ map: T.blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
      };
      this.root = new THREE.Group(); world.scene.add(this.root); this.levels = []; this.flames = []; this.halos = [];
      const sheet = (map, flick) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, t: { value: 0 }, o: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec4 at;attribute float h;uniform float t;varying vec2 u;void main(){u=uv;vec2 s=vec2(at.w,h);${flick ? 'float n=sin(t*9.+at.x*7.)*.1+sin(t*17.+at.z*5.)*.07;s*=vec2(1.-n*.6,1.+n);' : ''}vec4 p=modelViewMatrix*vec4(at.xyz,1.);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}`,
        fragmentShader: 'uniform sampler2D map;uniform float o;varying vec2 u;void main(){gl_FragColor=texture2D(map,u);gl_FragColor.a*=o;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
      this.haloMat = sheet(T.glow); this.flameMat = sheet(T.flame, true);
    }
    lights(g) { // every glow in a group becomes one draw call
      for (const [k, mat] of [['halos', this.haloMat], ['flames', this.flameMat]]) { const L = this[k]; this[k] = []; if (!L.length) continue; const q = new THREE.PlaneGeometry(1, 1), i = new THREE.InstancedBufferGeometry(); i.index = q.index; i.setAttribute('position', q.attributes.position); i.setAttribute('uv', q.attributes.uv); i.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(a => a.slice(0, 4))), 4)); i.setAttribute('h', new THREE.InstancedBufferAttribute(new Float32Array(L.map(a => a[4])), 1)); const m = new THREE.Mesh(i, mat); m.frustumCulled = false; m.renderOrder = 9; m.layers.set(1); g.add(m); }
    }
    sprite(map, x, y, z, s, parent, list, h = s) { list.push([x, y, z, s, h]); }
    clump(B, x, y, z, r, n, tint, drop = 0) { for (let i = 0; i < n; i++) { const s = r * rnd(.7, 1.25); const g = new THREE.PlaneGeometry(s, s); g.rotateX(rnd(-1.3, 1.3)); g.rotateY(rnd(6.28)); const px = x + rnd(-r, r) * .5, py = y + rnd(-.2, .45) * r - drop * rnd(), pz = z + rnd(-r, r) * .5, N = g.attributes.normal; for (let k = 0; k < N.count; k++) N.setXYZ(k, (px - x) * .6 + x * .03, .8, (pz - z) * .6 + z * .05); B.add('leaf', g, px, py, pz, 0, C(tint).multiplyScalar(rnd(.65, 1.1))); } }
    pot(B, x, y, z, s = 1, color = '#d8cdbb') { B.add('paint', lathe([[0, 0], [.2, 0], [.3, .3], [.27, .55], [.23, .55], [.22, .48], [0, .48]].map(p => [p[0] * s, p[1] * s])), x, y, z, 0, color); B.add('walnut', cyl(.025, .035, .8 * s, 6), x, y + .8 * s, z); this.clump(B, x, y + 1.4 * s, z, .85 * s, 16, '#dfe9c4'); B.add('blob', new THREE.PlaneGeometry(1.3 * s, 1.3 * s).rotateX(-PI / 2), x, y + .012, z); }
    chair(B, x, z, ry, tint) { const c = Math.cos(ry), s = Math.sin(ry), at = (m, g, a, y, b, col, rx = 0) => B.add(m, g, x + a * c + b * s, y, z - a * s + b * c, ry, col, rx);
      at('cloth', soft(.5, .1, .48, .045, 3), 0, .46, 0, tint); at('cloth', soft(.5, .4, .08, .035, 3), 0, .76, -.24, tint, -.14); for (const [a, b] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) at('walnut', cyl(.018, .013, .44, 4), a, .21, b); }
    stool(B, x, z, tint) { B.add('cloth', cyl(.2, .19, .09), x, .76, z, 0, tint); B.add('metal', cyl(.02, .02, .7, 8), x, .38, z, 0, '#8d7350'); B.add('metal', cyl(.19, .2, .025), x, .015, z, 0, '#8d7350'); B.add('metal', new THREE.TorusGeometry(.15, .01, 6, 20).rotateX(PI / 2), x, .28, z, 0, '#8d7350'); }
    place(B, x, y, z, ry) { const c = Math.cos(ry), s = Math.sin(ry), at = (m, g, a, h, b, col) => (B.d || B).add(m, g, x + a * c + b * s, y + h, z - a * s + b * c, ry, col);
      at('gloss', lathe([[0, .012], [.08, .01], [.135, .024], [.13, .014], [.07, 0], [0, 0]]), 0, 0, 0, '#f3efe6'); at('gloss', lathe([[0, .012], [.05, .01], [.088, .02], [.085, .012], [0, 0]], 18), 0, .015, 0, '#5c6b58'); at('metal', box(.014, .005, .19), -.18, .003, 0, '#d9c08a'); at('metal', box(.018, .005, .2), .18, .003, 0, '#d9c08a'); at('cloth', box(.09, .01, .2), -.27, .005, 0, '#c9643c');
      at('clear', lathe([[.03, 0], [.004, .006], [.004, .08], [.036, .11], [.036, .17], [.029, .2]], 14), .15, 0, -.17); }
    candle(B, g, x, y, z) { B = B.d || B; B.add('clear', cyl(.045, .04, .09, 14, true), x, y + .045, z); B.add('paint', cyl(.03, .03, .045, 12), x, y + .023, z, 0, '#f6ead2'); this.sprite(this.world.T.flame, x, y + .1, z, .09, g, this.flames, .13); this.sprite(this.world.T.glow, x, y + .1, z, .9, g, this.halos); }
    table(B, g, t, tint) {
      const { x, z, n } = t; t.y = .75;
      if (t.long) { B.add('walnut', soft(8.4, .08, 1.15, .03), x, .74, z); for (const a of [-3.2, 0, 3.2]) B.add('dark', box(.1, .7, .8), x + a, .35, z); B.add('blob', new THREE.PlaneGeometry(10, 2.6).rotateX(-PI / 2), x, .012, z); for (let i = 0; i < 7; i++) { const a = x - 3.6 + i * 1.2; for (const s of [-1, 1]) { this.chair(B, a, z + s * .85, s > 0 ? PI : 0, tint); this.place(B, a, .78, z + s * .36, s > 0 ? 0 : PI); } if (i % 2) this.candle(B, g, a + .6, .78, z); else this.clump(B, a + .6, .86, z, .2, 7, '#cfdcae'); } return; }
      const R = n > 4 ? .85 : n > 2 ? .62 : .42; t.r = R; B.add('walnut', cyl(R, R - .03, .045, 40), x, .74, z); B.add('dark', lathe([[0, 0], [R * .55, 0], [R * .5, .03], [.05, .08], [.035, .5], [.1, .72], [0, .72]]), x, 0, z); B.add('blob', new THREE.PlaneGeometry(R * 4.4, R * 4.4).rotateX(-PI / 2), x, .012, z);
      const base = Math.atan2(x, z - CZ) + (n === 2 ? PI / 2 : PI / n); for (let i = 0; i < n; i++) { const a = base + i / n * 2 * PI, sx = Math.sin(a), sz = Math.cos(a); this.chair(B, x + sx * (R + .3), z + sz * (R + .3), a + PI, tint); this.place(B, x + sx * (R - .17), .763, z + sz * (R - .17), a); } this.candle(B, g, x, .763, z); }
    sofa(B, x, z, ry, w, tint) { const c = Math.cos(ry), s = Math.sin(ry), at = (g, a, y, b, m = 'cloth', col = tint) => B.add(m, g, x + a * c + b * s, y, z - a * s + b * c, ry, col), k = Math.round(w / .8); at(soft(w, .24, .9, .07), 0, .26, 0); at(soft(w, .5, .22, .08), 0, .58, -.36); at(soft(.2, .4, .9, .07), -w / 2, .4, 0); at(soft(.2, .4, .9, .07), w / 2, .4, 0); for (let i = 0; i < k; i++) at(soft(w / k - .05, .16, .66, .06), (i + .5) * w / k - w / 2, .45, .08); at(soft(.42, .4, .16, .07), -w / 2 + .4, .68, -.14, 'cloth', '#ead9bd'); at(soft(.4, .36, .16, .07), w / 2 - .42, .66, -.14, 'cloth', '#c9643c'); B.add('blob', new THREE.PlaneGeometry(w + 1, 2).rotateX(-PI / 2), x, .012, z, ry); }
    pendant(B, g, x, z, y, r, color = '#b9874f') { B.add('dark', cyl(.008, .008, H - .45 - y, 5), x, (H - .45 + y) / 2, z); B.add('metal', lathe([[.03, r * .75], [r * .45, r * .66], [r * .85, r * .32], [r, 0], [r * .97, 0], [r * .8, r * .28], [r * .4, r * .6], [.02, r * .68]]), x, y, z, 0, color); B.add('glow', new THREE.SphereGeometry(r * .3, 12, 8), x, y + r * .16, z, 0, '#ffd9a0'); this.sprite(this.world.T.glow, x, y, z, 1.7, g, this.halos); }
    bottles(B, x, y, z, n, step) { for (let i = 0; i < n; i++) (B.d || B).add('gloss', lathe([[0, 0], [.036, 0], [.036, .17], [.013, .23], [.013, .3], [0, .3]], 7), x + i * step, y, z + rnd(-.03, .03), 0, ['#2e4a2f', '#5a2a1c', '#8a5a22', '#20302c', '#a77b3a'][Math.floor(rnd(5))]); }

    level(L, i) {
      const [a, b, dx] = SIZE[i], g = new THREE.Group(), B = new D.Builder(), T = this.world.T, fine = B.d = new D.Builder(), roof = i === 3; g.position.set(dx, i * H + .25, 0); L.a = a; L.b = b; L.dx = dx;
      const out = i ? 2.2 : 3.4;
      B.add(i ? 'plaster' : 'paving', plate(dShape(a + out, b + out, BACK - (i ? .8 : 1.2)), i ? .42 : .3, i ? .09 : 0), 0, -.02, 0); B.add(roof ? 'paving' : 'oak', plate(dShape(a - .02, b - .02, BACK), .04), 0, .005, 0);
      if (i) { B.add('walnut', plate(dShape(a + out - .5, b + out - .5, BACK - .4), .05), 0, -.44, 0); for (let k = 0; k < 30; k++) { const x = rnd(-a, a), z = rnd(-6, 7); if ((x / a) ** 2 + ((z - CZ) / b) ** 2 < .85) B.add('glow', cyl(.05, .05, .02, 10), x, -.5, z, 0, '#ffe0b0'); } }
      const front = arc(a, b, 30), sides = [[a, BACK], ...front.map(p => [p[0], p[1]]), [-a, BACK]];
      // light strip under the edge of each slab: also the highlight when a floor is chosen
      const strip = new THREE.Mesh(ribbon(arc(a + .5, b + .5, 60), -.57, -.49), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); if (i) g.add(strip);
      const rim = new THREE.Mesh(ribbon(arc(a + out + .1, b + out + .1, 64), -.3, -.13), new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0, side: THREE.DoubleSide })); g.add(rim);
      if (!roof) {
        const h = H - .48; B.add('glass', ribbon(sides, .04, h)); for (const [x, z, t] of front) B.add('dark', box(.07, h, .12), x, h / 2, z, PI / 2 - (t || 0)); B.add('dark', ribbon(sides, .02, .12)); B.add('dark', ribbon(sides, h - .12, h));
        B.add('stone', box(a * 2 + .7, h + .05, .5), 0, h / 2, BACK - .2); for (const s of [-1, 1]) B.add('stone', box(.5, h, 2.6), s * (a + .02), h / 2, BACK + 1.1);
        for (const s of [0, PI]) for (let k = 0; k < 11; k++) { const t = Math.abs(s - (.05 + k * .045 + (i % 2) * .1)), x = (a + 1.1) * Math.cos(t), z = CZ + (b + 1.1) * Math.sin(t); B.add('walnut', box(.07, h, .24), x, h / 2, z, PI / 2 - t); }
      } else {
        for (const [x, z, t] of arc(a + 1.2, b + 1.2, 34)) B.add('dark', cyl(.02, .02, 1, 6), x, .5, z); B.add('glass', ribbon(arc(a + 1.2, b + 1.2, 34), .1, .95)); const r = arc(a + 1.2, b + 1.2, 60); for (let k = 0; k < 60; k++) B.add('walnut', beam(r[k][0], 1.02, r[k][1], r[k + 1][0], 1.02, r[k + 1][1], .035));
        B.add('stone', box(a * 2 + .7, 1.6, .5), 0, .8, BACK - .2);
      }
      if (i) arc(a + out - .35, b + out - .35, 44).forEach(([x, z, t], k) => { B.add('plaster', box(1.02, .3, .42), x, .1, z, PI / 2 - t); if (this.world.lite && k % 2) return; const big = rnd() > .72; this.clump(B, x, big ? .7 : .4, z, big ? .95 : .6, big ? 9 : 5, '#d3dfb4'); if (rnd() > .35) this.clump(B, x + Math.cos(t) * .3, -.2, z + Math.sin(t) * .3, .5, 5, '#c7d79c', .9); });

      this['f' + i](B, g, L); L.tables.forEach(t => this.table(B, g, t, ['#b5653a', '#4f6b52', '#a98a5f', '#d8c7a6'][i]));
      const lamp = new THREE.PointLight('#ffbd7a', 1, 17, 1.6); lamp.position.set(dx, g.position.y + 3.2, i === 1 ? -2.4 : .8); this.root.add(lamp); // outside the floor: a light that vanishes forces every shader to be rebuilt
      g.add(B.build(this.mats)); const detail = fine.build(this.mats); detail.traverse(o => { o.castShadow = false; o.layers.set(1); }); g.add(detail); this.lights(g);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 64).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a1a' })); ring.visible = false; g.add(ring);
      const hit = new THREE.Mesh(plate(dShape(a + out, b + out, BACK - .8), H), new THREE.MeshBasicMaterial()); hit.position.set(dx, i * H + H - .25, 0); hit.updateMatrixWorld(); hit.userData.i = i;
      this.root.add(g); this.levels.push({ g, detail, lamp, strip, rim, ring, hit, lift: 0, base: g.position.y, hot: 0 });
    }

    f0(B, g) { // open kitchen
      const T = this.world.T; B.add('gloss', soft(12.4, .07, .95, .03), 0, 1.02, -1.9, 0, '#33443b'); B.add('walnut', box(12, .98, .5), 0, .5, -2.05); for (let k = 0; k < 60; k++) B.add('oak', box(.06, .96, .05), -5.9 + k * .2, .5, -1.78); for (let k = 0; k < 9; k++) { this.stool(B, -5.2 + k * 1.3, -1.15, '#b5653a'); if (k % 2 === 0) this.place(B, -5.2 + k * 1.3, 1.06, -1.7, 0); }
      B.add('metal', box(12, .9, .8), 0, .45, -6.35, 0, '#9a9c9c'); B.add('gloss', box(12, .05, .84), 0, .92, -6.35, 0, '#22272a');
      B.add('stone', box(5, 3.9, .9), 0, 1.95, -6.5); B.add('paint', cyl(1.05, 1.05, .14, 32).rotateX(PI / 2), 0, 1.5, -6.02, 0, '#0c0806'); B.add('paint', box(2.1, .62, .14), 0, 1.2, -6.02, 0, '#0c0806'); B.add('metal', new THREE.TorusGeometry(1.08, .05, 8, 32, PI), 0, 1.5, -5.97, 0, '#a8683a'); B.add('stone', box(3, .9, .36), 0, .45, -5.88); B.add('walnut', box(3.1, .08, .42), 0, .93, -5.88); for (const s of [-.45, 0, .5]) { B.add('walnut', cyl(.07, .07, .7, 8).rotateZ(PI / 2), s, .98 + Math.abs(s) * .1, -5.88, s); this.sprite(T.flame, s, 1.42, -5.8, .85, g, this.flames, 1.2); } this.sprite(T.glow, 0, 1.5, -5.6, 5, g, this.halos);
      B.add('metal', new THREE.CylinderGeometry(.5, 1.9, .9, 4, 1, true).rotateY(PI / 4), 4.4, 2.6, -6.1, 0, '#b9774a'); B.add('metal', new THREE.CylinderGeometry(.5, 1.9, .9, 4, 1, true).rotateY(PI / 4), -4.4, 2.6, -6.1, 0, '#b9774a'); for (const s of [-1, 1]) { B.add('metal', box(.7, 1, .7), s * 4.4, 3.4, -6.1, 0, '#b9774a'); for (let k = 0; k < 5; k++) { B.add('metal', cyl(.14, .12, .15 + k % 2 * .07), s * (3.3 + k * .5), 1.03, -6.3, 0, '#c07c4c'); B.add('gloss', cyl(.12, .1, .08), s * (3.2 + k * .45), 1.1, -2.05, 0, '#e9dfcd'); } }
      for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) this.pendant(B, g, x, -1.8, 2.25, .32); this.pot(B, -9.6, .02, -3.6, 1.35); this.pot(B, 9.6, .02, -3.6, 1.35, '#4a4a44');
    }
    f1(B, g) { // tree in the middle, wine wall behind
      B.add('walnut', box(14, 3.6, .3), 0, 1.85, -6.75); for (let r = 0; r < 6; r++) { B.add('oak', box(13.6, .04, .36), 0, .7 + r * .52, -6.45); if (r < 5) this.bottles(B, -6.6, .72 + r * .52, -6.42, this.world.lite ? 34 : 67, this.world.lite ? .39 : .2); B.add('glow', box(13.4, .015, .02), 0, 1.18 + r * .52, -6.56, 0, '#e09a52'); }
      B.add('stone', cyl(1.35, 1.35, .5, 40), .1, .27, 1.8); B.add('oak', cyl(1.42, 1.42, .06, 40), .1, .54, 1.8); for (let k = 0; k < 5; k++) { const a = k * 1.256; B.add('walnut', beam(.1, .5, 1.8, .1 + Math.cos(a) * .25, 1.7, 1.8 + Math.sin(a) * .25, .07)); B.add('walnut', beam(.1 + Math.cos(a) * .25, 1.7, 1.8 + Math.sin(a) * .25, .1 + Math.cos(a) * 1.1, 2.9, 1.8 + Math.sin(a) * 1.1, .035)); this.clump(B, .1 + Math.cos(a) * 1.05, 2.95, 1.8 + Math.sin(a) * 1.05, 1.05, 24, '#dbe6b8'); } this.clump(B, .1, 3.2, 1.8, 1.2, 26, '#e4edc4'); this.clump(B, .1, .75, 1.8, 1.1, 18, '#c8d9a0');
      for (const t of D.levels[1].tables) this.pendant(B, g, t.x, t.z, 2.2, .36, '#d9cdb8'); this.pot(B, 9.4, .02, -4.4, 1.4); this.pot(B, -9.4, .02, -4.4, 1.4, '#8d4e30'); this.sofa(B, -3.4, -4.6, 0, 3.4, '#5b7a5c'); this.sofa(B, 3.8, -4.6, 0, 3.4, '#5b7a5c');
      for (const x of [-3.4, 3.8]) { B.add('walnut', cyl(.42, .42, .05, 30), x, .46, -3.4); B.add('dark', cyl(.05, .22, .44), x, .23, -3.4); this.candle(B, g, x, .485, -3.4); }
    }
    f2(B, g) { // private dining and fireplace
      const T = this.world.T; B.add('metal', box(7.4, .05, .05), 0, 2.45, 2.3, 0, '#b08a55'); for (const s of [-3, 3]) B.add('dark', cyl(.01, .01, 1.5, 5), s, 3.2, 2.3); for (let k = 0; k < 13; k++) { const x = -3.6 + k * .6; B.add('gloss', new THREE.SphereGeometry(.11, 14, 10), x, 2.3, 2.3, 0, '#fff1d8'); B.add('glow', new THREE.SphereGeometry(.112, 14, 10), x, 2.3, 2.3, 0, '#ffe2b0'); if (k % 3 === 0) this.sprite(T.glow, x, 2.3, 2.3, 2, g, this.halos); }
      B.add('plaster', box(3.2, 3.9, .7), 6, 1.95, -6.5, 0, '#c9bda8'); B.add('paint', box(1.8, .75, .1), 6, .85, -6.12, 0, '#0c0806'); B.add('stone', box(3.6, .3, 1), 6, .17, -6.2); for (const s of [-.5, 0, .5]) this.sprite(T.flame, 6 + s, .92, -5.95, .6, g, this.flames, .85); this.sprite(T.glow, 6, 1, -5.8, 4, g, this.halos);
      B.add('cloth', plate(new THREE.Shape(new THREE.Path().absarc(0, 0, 2.3, 0, 2 * PI).getPoints(50)), .02), 5.6, .03, -3.6, 0, '#e2d6c0'); this.sofa(B, 8.2, -3.5, -PI / 2, 2.6, '#8d4e30'); this.sofa(B, 3.1, -3.6, PI / 2, 2.6, '#8d4e30'); B.add('gloss', cyl(.6, .6, .07, 40), 5.7, .4, -3.6, 0, '#33443b'); B.add('dark', cyl(.3, .4, .36), 5.7, .18, -3.6); this.candle(B, g, 5.7, .44, -3.6);
      B.add('walnut', box(9, 3.4, .3), -4.4, 1.75, -6.75); for (let r = 0; r < 5; r++) { B.add('oak', box(8.7, .05, .4), -4.4, .6 + r * .66, -6.5); let x = -8.5; while (r < 4 && x < -.4) { if (rnd() > .82) { B.add('gloss', lathe([[0, 0], [.08, 0], [.13, .15], [.05, .3], [.07, .34], [0, .34]]), x + .15, .63 + r * .66, -6.48, 0, ['#c9643c', '#e9dfcd', '#4f6b52'][Math.floor(rnd(3))]); x += .5; } else { const w = rnd(.03, .07), h = rnd(.26, .42); B.d.add('paint', box(w, h, .24), x, .63 + r * .66 + h / 2, -6.45, 0, ['#8b3f25', '#d9c7a4', '#3e5545', '#2c3440', '#b58a4b', '#efe6d4'][Math.floor(rnd(6))]); x += w + .008; } } }
      for (const t of D.levels[2].tables.slice(1)) this.pendant(B, g, t.x, t.z, 2.1, .4, '#8d4e30'); this.pot(B, 8.8, .02, .6, 1.3);
    }
    f3(B, g) { // round bar under its own small D
      const T = this.world.T; const roof = 3.3; B.add('plaster', plate(dShape(5.6, 4.6, -5.9).clone(), .28, .06), 0, roof + .3, -1.4); B.add('walnut', plate(dShape(5.3, 4.3, -5.6), .04), 0, roof - .02, -1.4); const st = arc(5, 4, 40); B.add('glow', ribbon(st.map(p => [p[0], p[1] - 1.4]), roof - .1, roof - .04), 0, 0, 0, 0, '#ffc27a'); for (const [x, z] of [[-4.6, -4], [4.6, -4], [-3.2, .4], [3.2, .4]]) B.add('stone', box(.4, roof, .4), x, roof / 2, z);
      for (let k = 0; k < 24; k++) { const a = rnd(6.28), r = rnd(1.5, 4.6); this.clump(B, Math.cos(a) * r, roof + .6, -2.8 + Math.sin(a) * r * .75, rnd(.8, 1.5), 9, '#d3dfb4'); }
      B.add('walnut', cyl(2.1, 2.1, 1, 60, true), 0, .5, -2.8); B.add('gloss', new THREE.RingGeometry(1.75, 2.4, 60).rotateX(-PI / 2), 0, 1.06, -2.8, 0, '#33443b'); B.add('gloss', cyl(2.4, 2.4, .06, 60, true), 0, 1.03, -2.8, 0, '#33443b'); for (let k = 0; k < 60; k++) { const a = k / 60 * 2 * PI; B.add('oak', box(.08, .96, .05), Math.sin(a) * 2.13, .5, -2.8 + Math.cos(a) * 2.13, a); }
      for (const [r, y] of [[.7, 1.2], [.58, 1.62], [.46, 2.04]]) { B.add('oak', cyl(r, r, .04, 40), 0, y, -2.8); B.add('glow', cyl(r - .03, r - .03, .015, 40), 0, y - .03, -2.8, 0, '#ffb66a'); for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI; this.bottles(B, Math.sin(a) * (r - .09), y + .02, -2.8 + Math.cos(a) * (r - .09), 1, 0); } } B.add('walnut', cyl(.2, .2, 3, 16), 0, 1.5, -2.8);
      for (let k = 0; k < 9; k++) { const a = -2 + k * .5; this.stool(B, Math.sin(a) * 2.85, -2.8 + Math.cos(a) * 2.85, '#d8c7a6'); }
      B.add('stone', cyl(.85, .7, .5, 32), 4.6, .25, 2.4); B.add('paint', cyl(.7, .7, .04, 32), 4.6, .5, 2.4, 0, '#0c0806'); for (const [x, z] of [[0, 0], [.25, .15], [-.25, .1], [.05, -.25]]) this.sprite(T.flame, 4.6 + x, .95, 2.4 + z, .7, g, this.flames, 1); this.sprite(T.glow, 4.6, 1, 2.4, 5, g, this.halos); this.sofa(B, 7.2, 1.9, -1.8, 2.4, '#c9b48d'); this.sofa(B, 5.2, 4.7, -2.95, 2.4, '#c9b48d'); this.sofa(B, 6.3, -4.2, -.7, 2.2, '#c9b48d');
      const P = [[-9.8, 2.2], [-6.2, 6.1], [0, 7.8], [6.2, 6.1], [9.8, 2.2]]; P.forEach(([x, z]) => B.add('dark', cyl(.035, .045, 3, 8), x, 1.5, z)); const line = (a, b) => { for (let k = 0; k <= 10; k++) { const t = k / 10, y = 3 + (b[2] - 3) * t - Math.sin(t * PI) * .5, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; B.add('glow', new THREE.SphereGeometry(.05, 8, 6), x, y - .06, z, 0, '#ffdca0'); if (k % 3 === 1) this.sprite(T.glow, x, y, z, .9, g, this.halos); if (k) B.add('dark', beam(this._p[0], this._p[1], this._p[2], x, y, z, .008)); this._p = [x, y, z]; } }; P.forEach((p, k) => { line(p, [(k - 2) * 2, .6, 3.3]); if (k) line(P[k - 1], [...p, 3]); });
      for (const x of [-9.6, 9.4]) this.pot(B, x, .02, -5.4, 1.7);
    }

    garden() {
      const B = new D.Builder(), g = new THREE.Group(), T = this.world.T, W = this.world, pave = (w, d, x, z, y = .12) => B.add('paving', box(w, .5, d), x, y - .25, z);
      pave(9.4, 1.6, 0, 12.6); for (const s of [-1, 1]) { pave(2.6, 23, s * 5.1, 24, .08); B.add('stone', box(.4, .5, 22.6), s * 3.62, .02, 24.2); for (let k = 0; k < 5; k++) { const z = 14.5 + k * 4.6, x = s * 7; B.add('dark', box(.12, .7, .12), x, .35, z); B.add('glow', box(.14, .16, .14), x, .74, z, 0, '#ffd9a0'); this.sprite(T.glow, x, .8, z, 3, g, this.halos); B.add('leaf', D.leafyGeo.clone().scale(.34, .24, .34), x + s * 1, -.5, z + 2.3, k, '#d5e0b6'); } for (let k = 0; k < 44; k++) this.clump(B, s * 6.75, .3, 13.4 + k * .52, .55, 5, '#c6d69f'); }
      B.add('stone', box(7.6, .5, .4), 0, .02, 35.4); B.add('paint', box(7, .2, 22), 0, -.5, 24.3, 0, '#1b2f30'); pave(13, 3, 0, 37, .08);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 22.2).rotateX(-PI / 2), W.poolMat); pool.position.set(0, .06, 24.2); g.add(pool); W.waters.push(pool);
      // sign wall
      B.add('stone', box(6.6, 2.3, .55), 11.2, 1.1, 14.6, -.5); const sign = this.sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshBasicMaterial({ map: T.sign, transparent: true, depthWrite: false })); sign.position.set(11.2 - Math.sin(.5) * .32, 1.25, 14.6 + Math.cos(.5) * .32); sign.rotation.y = -.5; g.add(sign); this.sprite(T.glow, 11.1, .4, 15.3, 6, g, this.halos); for (let k = 0; k < 14; k++) this.clump(B, 8.6 + k * .42, .25, 14 + k * .23, .8, 8, '#d3dfb4');
      // jetty on the east shore
      for (let k = 0; k < 92; k++) B.add('oak', box(.26, .07, 2.6), 16.4 + k * .28, .34, 1.5, 0, C('#fff').multiplyScalar(rnd(.7, .95))); for (let k = 0; k < 24; k++) B.add('oak', box(.26, .07, 7), 42.2 + k * .28, .34, 1.5, 0, C('#fff').multiplyScalar(rnd(.7, .95))); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const x = 18.5 + k * 3.7; B.add('walnut', cyl(.09, .09, 3, 8), x, -.6, 1.5 + s * 1.35); B.add('glow', cyl(.1, .1, .14, 10), x, 1.02, 1.5 + s * 1.35, 0, '#ffd9a0'); this.sprite(T.glow, x, 1.05, 1.5 + s * 1.35, 2.2, g, this.halos); }
      const hull = lathe([[0, -.35], [.5, -.3], [.78, 0], [.86, .3], [.8, .3], [.7, 0], [0, -.15]], 28).scale(1, 1, 3); B.add('walnut', hull, 45, -.2, -5, .25); for (const z of [-1, .5]) B.add('oak', box(1.4, .05, .35), 45 + z * .25, .02, -5 + z, .25); this.pot(B, 43.2, .38, 4, 1.1); this.sofa(B, 46.2, 3.8, PI, 2.4, '#c9b48d');
      g.add(B.build(this.mats)); g.children.at(-1).children.forEach(m => { if (m.name === 'blob') m.visible = false; }); this.root.add(g); this.lights(g);
      const uplights = [[0, 15]]; this.outLamps = uplights.map(([x, z]) => { const l = new THREE.PointLight('#ffb46b', 1, 22, 1.5); l.position.set(x, 2.4, z); g.add(l); return l; });
    }

    light(k) { // lamps from 0 to 1
      this.k = k; this.outLamps.forEach(l => l.intensity = k * k * 12);
      this.mats.glow.color.setScalar(.75 + k * 1.3); this.sign.material.color.set('#fff0d8').multiplyScalar(.8 + k * .6); this.haloMat.uniforms.o.value = Math.max(0, k * .62 - .06);
    }
    tick(t, dt, hot) {
      this.flameMat.uniforms.t.value = t % 1000;
      this.levels.forEach((l, i) => { l.hot += ((hot === i ? 1 : 0) - l.hot) * Math.min(1, dt * 9); l.rim.material.opacity = l.hot * .95; l.rim.visible = l.hot > .01; l.strip.material.color.set('#ffa552').multiplyScalar(.25 + this.k * 1.2); });
      this.levels.forEach(l => l.lamp.intensity = (7 + this.k * 26) * (1 - l.lift)); this.levels[0].lamp.intensity *= (1 + Math.sin(t * 11) * .03 + Math.sin(t * 7.3) * .03);
    }
  };
}
