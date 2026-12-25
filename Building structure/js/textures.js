/* Every surface is painted in code, so the site ships without image files. */
{
  let seed = 7;
  const rnd = D.rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  D.noise = (() => {
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
      return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
    return (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * n(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
  })();
  const canvas = (s, f) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); return c; };
  const tex = (c, metres, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const speck = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd(a)})`; g.fillRect(rnd(s), rnd(s), rnd(1, 3), rnd(1, 3)); } };
  // colour with transparent pixels filled in, so leaf edges do not go dark in the distance
  const cutout = (c, rgb) => { const s = c.width, d = c.getContext('2d').getImageData(0, 0, s, s).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 90) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; }
    const t = new THREE.DataTexture(new Uint8Array(d.buffer), s, s); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };

  D.textures = () => {
    const T = {};
    const planks = (base, vary) => canvas(1024, (g, s) => { const rows = 8, h = s / rows; for (let r = 0; r < rows; r++) { let x = -rnd(300); while (x < s) { const w = rnd(380, 620), l = base[2] + rnd(-vary, vary); g.fillStyle = `hsl(${base[0] + rnd(-3, 3)},${base[1]}%,${l}%)`; g.fillRect(x, r * h, w, h);
      for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(40,18,5,${rnd(.02, .11)})`; g.lineWidth = rnd(.6, 2); const y = r * h + rnd(h); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * .3, y + rnd(-6, 6), x + w * .6, y + rnd(-6, 6), x + w, y); g.stroke(); }
      g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(x, r * h, 2, h); x += w; } g.fillRect(0, r * h, s, 2); } });
    T.oak = tex(planks([30, 38, 56], 5), 2.4); T.walnut = tex(planks([21, 38, 25], 4), 2);
    const stones = []; { let y = 0; while (y < 1024) { const h = Math.min(rnd(44, 96), 1024 - y); let x = 0; while (x < 1024) { let w = rnd(70, 230); if (1024 - x - w < 60) w = 1024 - x; stones.push([x, y, w, h, rnd(), rnd()]); x += w; } y += h; } }
    const wall = bump => canvas(1024, (g, s) => { g.fillStyle = bump ? '#111' : '#6d6354'; g.fillRect(0, 0, s, s); for (const [x, y, w, h, a, b] of stones) { g.fillStyle = bump ? `hsl(0,0%,${45 + a * 45}%)` : `hsl(${32 + b * 10},${10 + b * 14}%,${46 + a * 24}%)`; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 9); g.fill(); } speck(g, s, 26000, bump ? .22 : .1); });
    T.stone = tex(wall(false), 3); T.stoneB = tex(wall(true), 3, false);
    T.paving = tex(canvas(1024, (g, s) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const o = j % 2 ? 256 : 0; for (const d of [0, -1024]) { g.fillStyle = `hsl(36,13%,${70 + ((i * 7 + j * 5) % 4) * 1.8}%)`; g.fillRect(i * 512 + o + d, j * 256, 512, 256); } } speck(g, s, 40000, .07); g.fillStyle = 'rgba(70,60,48,.55)'; for (let j = 0; j < 4; j++) { g.fillRect(0, j * 256, s, 4); for (let i = 0; i < 2; i++) g.fillRect(i * 512 + (j % 2 ? 256 : 0), j * 256, 4, 256); } }), 3.2);
    T.grass = tex(canvas(1024, (g, s) => { g.fillStyle = '#8b9a62'; g.fillRect(0, 0, s, s); for (let i = 0; i < 30000; i++) { g.strokeStyle = `hsla(${rnd(66, 98)},${rnd(22, 42)}%,${rnd(32, 68)}%,.5)`; const x = rnd(s), y = rnd(s); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-5, 5), y - rnd(4, 14)); g.stroke(); } }), 6);
    T.weave = tex(canvas(256, (g, s) => { g.fillStyle = '#eee'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 4) { g.fillStyle = `rgba(0,0,0,${rnd(.03, .1)})`; g.fillRect(i, 0, 2, s); g.fillStyle = `rgba(0,0,0,${rnd(.03, .1)})`; g.fillRect(0, i, s, 2); } }), .5);
    T.leaf = cutout(canvas(256, (g, s) => { for (let i = 0; i < 110; i++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * 104; g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(rnd(6.28)); g.fillStyle = `hsl(${rnd(72, 104)},${rnd(30, 46)}%,${rnd(26, 52)}%)`; g.beginPath(); g.ellipse(0, 0, rnd(9, 17), rnd(4, 7), 0, 0, 7); g.fill(); g.restore(); } }), [82, 104, 52]);
    T.pine = cutout(canvas(256, (g, s) => { g.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const y = rnd(6, 250), w = 112 * Math.pow(1 - y / 262, .7) + 6, side = rnd() > .5 ? 1 : -1, x0 = rnd(w * .8); g.strokeStyle = `hsl(${rnd(92, 134)},${rnd(22, 38)}%,${rnd(16, 38)}%)`; g.lineWidth = rnd(2, 4); g.beginPath(); g.moveTo(128 + side * x0, y); g.lineTo(128 + side * Math.min(x0 + rnd(12, 26), w + 6), y + rnd(8, 22)); g.stroke(); } }), [44, 66, 44]);
    const radial = stops => { const t = new THREE.CanvasTexture(canvas(128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([p, c]) => r.addColorStop(p, c)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })); t.colorSpace = THREE.SRGBColorSpace; return t; };
    T.glow = radial([[0, 'rgba(255,214,150,.9)'], [.2, 'rgba(255,180,95,.35)'], [1, 'rgba(255,150,60,0)']]);
    T.blob = radial([[0, 'rgba(0,0,0,.6)'], [.5, 'rgba(0,0,0,.36)'], [1, 'rgba(0,0,0,0)']]);
    T.flame = new THREE.CanvasTexture(canvas(128, g => { for (let i = 0; i < 12; i++) { const y = 112 - i * 8, r = 34 * (1 - i / 13); const q = g.createRadialGradient(64, y, 0, 64, y, r); q.addColorStop(0, `rgba(255,${230 - i * 12},${130 - i * 9},.5)`); q.addColorStop(1, 'rgba(255,70,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } })); T.flame.colorSpace = THREE.SRGBColorSpace;
    T.sign = new THREE.CanvasTexture(canvas(1024, g => { g.fillStyle = '#fff'; g.font = '700 118px "Albert Sans",Arial,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('D RESTAURANT', 512, 512, 980); }));
    return T;
  };
}
