/* Sky, light, lake, land and trees. */
{
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), { rnd, noise } = D;
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const WATER = -.35;

  /* Collects many small shapes and returns one mesh per material */
  D.Builder = class {
    constructor() { this.parts = {}; }
    add(mat, geo, x = 0, y = 0, z = 0, ry = 0, color = 0xffffff, rx = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
      (this.parts[mat] ||= []).push([g, C(color)]); return this;
    }
    build(mats) {
      const out = new THREE.Group();
      for (const k in this.parts) {
        const L = this.parts[k], n = L.reduce((s, [g]) => s + g.attributes.position.count, 0), g = new THREE.BufferGeometry();
        for (const [name, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * w); let o = 0; for (const [p] of L) { a.set(p.attributes[name].array, o); o += p.attributes[name].array.length; } g.setAttribute(name, new THREE.BufferAttribute(a, w)); }
        const c = new Float32Array(n * 3); let o = 0; for (const [p, q] of L) for (let i = 0; i < p.attributes.position.count; i++) { c[o++] = q.r; c[o++] = q.g; c[o++] = q.b; }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        const m = new THREE.Mesh(g, mats[k]); m.name = k; const soft = /glass|blob|glow|water/.test(k); m.castShadow = !soft; m.receiveShadow = !soft; out.add(m);
      }
      return out;
    }
  };

  /* one row per hour: position on slider, sun height, sun, strength, top of sky, horizon, fill light, lamps */
  const HOURS = [
    [0, 27, '#fff0d6', 4.2, '#1556b0', '#8fc1ea', .5, .22],
    [.21, 17, '#ffdba6', 4.6, '#1d5fb6', '#a3c9e6', .5, .35],
    [.34, 8, '#ffb568', 4.2, '#2f62ad', '#f5b67c', .6, .55],
    [.52, 1, '#ff7d49', 1.2, '#2c4070', '#e08d6c', .7, .85],
    [.64, -4, '#c06a6a', 0, '#16244a', '#6a5a7c', .8, 1],
    [.8, 38, '#8fabe0', .8, '#0a1836', '#33507f', .85, 1],
    [1, 42, '#8fabe0', 1, '#060d20', '#1d3157', .8, 1]
  ];
  const skyShader = {
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sunD;uniform float night;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*n(p);p=p*2.05+7.;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62));
      float s=max(dot(v,sunD),0.);c+=sunC*(pow(s,900.)*7.+pow(s,24.)*.24+pow(s,4.)*.1)*(1.-night);
      c+=sunC*(smoothstep(.99962,.9998,s)*2.2+pow(s,300.)*.12)*night;
      if(v.y>.015){vec2 q=v.xz/(v.y+.16);float f=smoothstep(.5,.78,fb(q*vec2(.9,1.5)+3.))*smoothstep(.015,.2,v.y);
        float l=smoothstep(.2,.75,fb(q*vec2(.9,1.5)+3.+sunD.xz*.12));vec3 lit=mix(hor*1.02+sunC*.36,mix(top,hor,.55),l);c=mix(c,lit,f*mix(.78,.14,night));
        vec2 g=v.xz/(1.+v.y)*300.;float st=h(floor(g));c+=step(.994,st)*smoothstep(.45,.05,length(fract(g)-.5))*night*night*(1.-f)*.9*h(floor(g)+9.);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  };

  D.World = class {
    constructor(renderer, T, lite) {
      Object.assign(this, { renderer, T, lite }); this.amb = { value: C(0) };
      const s = this.scene = new THREE.Scene(); s.fog = new THREE.FogExp2(0xffffff, .0026);
      const u = this.sky = { top: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, sunD: { value: V(0, 1, 0) }, night: { value: 0 } };
      const dome = () => new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({ ...skyShader, uniforms: u, side: THREE.BackSide, depthWrite: false }));
      const sky = dome(); sky.renderOrder = 5; s.add(sky); // drawn last, so only the open sky costs anything
      this.envScene = new THREE.Scene(); this.envScene.add(dome());
      this.envGround = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2).translate(0, -30, 0), new THREE.MeshBasicMaterial()); this.envScene.add(this.envGround);
      this.pmrem = new THREE.PMREMGenerator(renderer);
      const l = this.sun = new THREE.DirectionalLight(0xffffff, 3); l.castShadow = true; l.shadow.mapSize.setScalar(lite ? 1024 : 2048); l.shadow.bias = -.0004; l.shadow.normalBias = .05;
      Object.assign(l.shadow.camera, { left: -40, right: 40, top: 40, bottom: -34, near: 10, far: 190 }); s.add(l, l.target);
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x70624a, .5); s.add(this.hemi);
    }

    // cheap material for land and leaves: plain shading plus an even sky light
    matte(o) {
      const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = s => { s.uniforms.amb = this.amb; s.fragmentShader = 'uniform vec3 amb;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance += amb;'); };
      m.customProgramCacheKey = () => 'matte'; return m;
    }

    ground(x, z) { // height of the land at a point
      const r = Math.hypot(x, z), a = Math.atan2(z, x), w = noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 3);
      const neck = Math.exp(-((Math.atan2(Math.sin(a + 2.2), Math.cos(a + 2.2)) / .3) ** 2)); // strip of land at the back
      const shore = 45 + w * 16 + neck * 160, fine = noise(x * .06, z * .06);
      let y = -.06 - smooth(shore - 7, shore + 9, r) * 3.4 + smooth(20, 46, r) * smooth(shore + 2, shore - 14, r) * (fine - .3) * 1.7;
      const far = smooth(195 + w * 60, 470, r); y += far * (9 + 118 * Math.pow(noise(Math.cos(a) * 3.1 + 2, Math.sin(a) * 3.1 + r * .003, 5), 1.7)) + smooth(165 + w * 60, 190 + w * 60, r) * 3 + far * (noise(x * .022, z * .022, 5) - .45) * 30;
      return y;
    }

    land() {
      const A = 200, R = 100, P = [], N = [], U = [], I = [], grass = C('#7d9150'), dry = C('#a59a63'), wood = C('#33472f'), rock = C('#7d7a76'), sand = C('#a8977a'), c = C(0);
      for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const r = 560 * Math.pow(j / R, 1.75), a = i / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = this.ground(x, z); P.push(x, y, z); U.push(x, z);
        c.copy(grass).lerp(dry, smooth(.35, .7, noise(x * .05 + 9, z * .05)) * .7); if (r < 130) c.lerp(sand, smooth(-.15, -.7, y)); else c.copy(wood).lerp(rock, smooth(40, 66, y + noise(x * .05, z * .05) * 26)); N.push(c.r, c.g, c.b); }
      for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; I.push(p, p + 1, q, q, p + 1, q + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.matte({ map: this.T.grass, vertexColors: true })); m.receiveShadow = true; this.scene.add(m);
    }

    water() { // one planar mirror feeds the lake and the garden pool
      const px = this.lite ? 320 : 640; this.mirror = new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType, samples: 0 }); this.eye = new THREE.PerspectiveCamera();
      const w = this.waterU = { map: { value: this.mirror.texture }, mat: { value: new THREE.Matrix4() }, t: { value: 0 }, deep: { value: C(0) }, fogC: { value: C(0) }, rip: { value: 1 } };
      const mat = calm => new THREE.ShaderMaterial({ uniforms: { ...w, rip: { value: calm } },
        vertexShader: 'uniform mat4 mat;varying vec4 m;varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;m=mat*q;gl_Position=projectionMatrix*viewMatrix*q;}',
        fragmentShader: `uniform sampler2D map;uniform float t,rip;uniform vec3 deep,fogC;varying vec4 m;varying vec3 p;
          vec2 w(vec2 q){vec2 s=vec2(0.);float a=1.;for(int i=0;i<4;i++){float k=float(i)*2.4;vec2 d=vec2(cos(k),sin(k));float f=dot(d,q)+t*(.8+a);s+=d*cos(f+sin(q.y*.7+q.x*.4))*a;q=q*1.7+3.1;a*=.62;}return s;}
          void main(){vec3 v=cameraPosition-p;float L=length(v);v/=L;vec2 n=w(p.xz*.75)*rip/(1.+L*.05);
          float f=.05+.95*pow(1.-clamp(dot(v,normalize(vec3(n.x*.05,1.,n.y*.05))),0.,1.),4.);
          vec3 r=texture2D(map,m.xy/m.w+n*vec2(.0045,.011)).rgb;vec3 c=mix(deep,r,clamp(f+.12,0.,1.));
          c=mix(c,fogC,1.-exp(-L*L*.0026*.0026));gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }` });
      const lake = new THREE.Mesh(new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2), mat(1)); lake.position.y = WATER; this.scene.add(lake);
      this.poolMat = mat(.22); this.waters = [lake];
    }

    trees() {
      const { T, scene, lite } = this, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = C(0);
      const cards = (n, place) => { const P = [], N = [], U = [], q = new THREE.PlaneGeometry(1, 1).toNonIndexed(), a = V(0, 0, 0); for (let i = 0; i < n; i++) { const { m, nor } = place(i); for (let k = 0; k < 6; k++) { a.fromBufferAttribute(q.attributes.position, k).applyMatrix4(m); P.push(a.x, a.y, a.z); N.push(nor.x, nor.y, nor.z); U.push(q.attributes.uv.getX(k), q.attributes.uv.getY(k)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; };
      this.cards = cards;
      const foliage = map => this.matte({ map, alphaTest: .42, side: THREE.DoubleSide }); // normals point out of the crown
      const bark = this.matte({ color: '#5b4636' });
      const blobs = Array.from({ length: 8 }, (_, i) => V(Math.cos(i * 2.4) * rnd(.5, 1.7), rnd(3, 6), Math.sin(i * 2.4) * rnd(.5, 1.7)));
      const leafy = D.leafyGeo = cards(lite ? 90 : 130, i => { const b = blobs[i % 8], d = V(rnd(-1, 1), rnd(-.7, 1), rnd(-1, 1)).normalize(), p = b.clone().addScaledVector(d, rnd(.7, 1.35)); return { m: M.clone().compose(p, Q.setFromEuler(new THREE.Euler(rnd(6), rnd(6), rnd(6))).clone(), V(1, 1, 1).multiplyScalar(rnd(1.35, 2))), nor: p.clone().sub(V(0, 3.8, 0)).normalize().add(V(0, .35, 0)).normalize() }; });
      const PN = lite ? 80 : 115, pine = cards(PN, i => { const f = Math.pow(i / PN, .8), a = i * 2.399, y = 1.1 + f * 8.4, L = 2.5 * (1 - f) + .45, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05 - rnd(.35), a, 0, 'YXZ')), d = V(Math.sin(a), 0, Math.cos(a)); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI)); return { m: M.clone().compose(d.clone().multiplyScalar(L * .46).add(V(0, y - L * .12, 0)), q, V(L * 1.15, L * 1.2, 1)), nor: d.clone().multiplyScalar(.8).add(V(0, .6, 0)).normalize() }; });
      const spots = [[], []];
      for (let i = 0, n = 0; i < 5000 && n < (lite ? 80 : 150); i++) { const a = rnd(6.283), r = rnd(21, 62), x = Math.cos(a) * r, z = Math.sin(a) * r, y = this.ground(x, z); if (y < -.32 || (Math.abs(x) < 15 && z > 0) || (x > 12 && z > -6 && z < 9) || (z > 24 && x > -4) || (x * .58 + z * .81 > 0 && Math.abs(x * .81 - z * .58) < 19) || (x * .92 + z * .38 > 0 && Math.abs(x * .38 - z * .92) < 13) || noise(x * .07 + 40, z * .07) < .46) continue; const k = noise(x * .04, z * .04 + 70) > .47 ? 0 : 1; if (spots[k].some(p => Math.hypot(p[0] - x, p[2] - z) < 3)) continue; spots[k].push([x, y, z]); n++; }
      const put = (geo, mat, list, size, tint) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z], i) => { const h = size[0] + ((x * 7.3 + z * 3.1) % 1 + 1) % 1 * size[1]; m.setMatrixAt(i, M.compose(V(x, y - .1, z), Q.setFromEuler(new THREE.Euler(0, x * 9, 0)), V(h, h, h))); if (tint) m.setColorAt(i, c.setHSL(tint[0] + ((x * 3.7) % 1) * .03, tint[1], tint[2] + ((z * 5.1) % 1) * .1)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
      const LM = foliage(T.leaf), PM = foliage(T.pine); D.leafMap = T.leaf;
      put(leafy, LM, spots[0], [.75, .7], [.2, .28, .78]); put(pine, PM, spots[1], [.7, .75], [.24, .15, .85]);
      put(new THREE.CylinderGeometry(.09, .2, 4.2, 7).translate(0, 2, 0), bark, spots[0], [.75, .7]); put(new THREE.CylinderGeometry(.03, .2, 9, 7).translate(0, 4.4, 0), bark, spots[1], [.7, .75]);
      // forest across the lake
      const F = [], cone = new D.Builder().add('a', new THREE.ConeGeometry(2.4, 7, 5, 1, true), 0, 4.4).add('a', new THREE.ConeGeometry(1.6, 5.6, 5, 1, true), 0, 7.6).build({ a: 0 }).children[0].geometry; cone.deleteAttribute('color');
      for (let i = 0; F.length < (lite ? 1800 : 4200) && i < 60000; i++) { const a = rnd(6.283), r = 185 + 220 * Math.pow(rnd(), 1.1), x = Math.cos(a) * r, z = Math.sin(a) * r, y = this.ground(x, z); if (y > 1.5 && y < 44 + rnd(14)) F.push([x, y, z]); }
      const far = new THREE.InstancedMesh(cone, this.matte({}), F.length); F.forEach(([x, y, z], i) => { const h = rnd(.5, 1.05); far.setMatrixAt(i, M.compose(V(x, y - 1, z), Q.identity(), V(h, h * rnd(.9, 1.4), h))); far.setColorAt(i, c.setHSL(rnd(.24, .34), .27, rnd(.13, .23))); }); far.frustumCulled = false; scene.add(far); this.far = far;
      // grass tufts
      const tuft = cards(3, i => ({ m: M.clone().compose(V(0, .2, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.05, 0)), V(.7, .5, 1)), nor: V(0, 1, 0) })), G = [];
      for (let i = 0; i < 20000 && G.length < (lite ? 500 : 1800); i++) { const a = rnd(6.283), r = rnd(19, 50), x = Math.cos(a) * r, z = Math.sin(a) * r, y = this.ground(x, z); if (y > -.25 && !(Math.abs(x) < 9.5 && z > 0) && !(x > 12 && Math.abs(z - 1.5) < 2.4) && noise(x * .15, z * .15) > .42) G.push([x, y + .05, z]); }
      const tufts = this.tufts = put(tuft, LM, G, [.6, 1], [.19, .3, .78]); tufts.castShadow = false; tufts.layers.set(1);
    }

    hour(t, full) { // t from 0, afternoon, to 1, night
      let i = 0; while (i < HOURS.length - 2 && t > HOURS[i + 1][0]) i++;
      const a = HOURS[i], b = HOURS[i + 1], k = Math.min(1, (t - a[0]) / (b[0] - a[0])), mix = n => a[n] + (b[n] - a[n]) * k, col = (o, n) => o.copy(C(a[n])).lerp(C(b[n]), k), u = this.sky, moon = t > .64;
      col(u.top.value, 4); col(u.hor.value, 5); col(u.sunC.value, 2); u.night.value = smooth(.56, .82, t); this.lamps = mix(7);
      const el = (moon ? 40 : mix(1)) * Math.PI / 180, az = moon ? 3.9 : 1.86 - t * .2; u.sunD.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * (moon ? 1 : 1));
      const d = u.sunD.value.clone(); d.y = Math.max(d.y, .07); this.sun.position.copy(d.normalize()).multiplyScalar(95); this.sun.target.position.set(0, 4, 4); this.sun.color.copy(u.sunC.value); this.sun.intensity = mix(3);
      this.hemi.intensity = mix(6); this.hemi.color.copy(u.hor.value).lerp(u.top.value, .4).lerp(C('#fff'), .25);
      this.scene.fog.color.copy(u.hor.value).lerp(u.top.value, .16); this.waterU.fogC.value.copy(this.scene.fog.color); this.waterU.deep.value.copy(C('#12363c')).multiplyScalar(.12 + .88 * (1 - u.night.value)).lerp(u.top.value, .15);
      this.envGround.material.color.copy(u.hor.value).multiply(C('#8d8468')).multiplyScalar(.55);
      this.amb.value.copy(u.hor.value).lerp(u.top.value, .45).multiplyScalar(1.5);
      if (!full) return; const old = this.env; this.env = this.pmrem.fromScene(this.envScene, 0, 1, 2000); this.scene.environment = this.env.texture; old?.dispose();
    }

    reflect(cam) {
      const e = this.eye, r = this.renderer, up = V(0, 1, 0); cam.updateMatrixWorld();
      const pos = V(0, 0, 0).setFromMatrixPosition(cam.matrixWorld), dir = V(0, 0, -1).applyQuaternion(cam.quaternion); if (pos.y < WATER + .1) return;
      e.position.set(pos.x, 2 * WATER - pos.y, pos.z); e.up.copy(up.clone().applyQuaternion(cam.quaternion)); e.up.y *= -1;
      e.lookAt(pos.x + dir.x, 2 * WATER - pos.y - dir.y, pos.z + dir.z); e.updateMatrixWorld(); e.projectionMatrix.copy(cam.projectionMatrix);
      this.waterU.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
      const p = new THREE.Plane().setFromNormalAndCoplanarPoint(up, V(0, WATER, 0)).applyMatrix4(e.matrixWorldInverse), c = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), m = e.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
      c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
      this.waters.forEach(w => w.visible = false); const s = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.mirror); r.clear(); r.render(this.scene, e); r.setRenderTarget(null); r.shadowMap.needsUpdate = s; this.waters.forEach(w => w.visible = true);
    }
  };
}
