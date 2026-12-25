/* The woman in the saree, drawn in code. Her saree is cut from the same silk as the scenes.
   Drawn on a 100 x 250 grid; o = { s: saree silk, blouse, pallu, border, skin, hair, flip, bride } */
(function () {
  const SKIN = [['#c98d63', '#a56a45'], ['#a86d47', '#83502f'], ['#dba67c', '#b67d55'], ['#8a5636', '#693d24']];
  const G = '#e3b24f', GD = '#8f5f1c', GL = '#ffe6a3';
  D.figure = function (H, o) {
    const W = Math.round(H * .44), k = H / 250, c = document.createElement('canvas'); c.width = W; c.height = Math.round(H);
    const x = c.getContext('2d'), s = o.s, body = s, brd = o.border || s, pal = o.pallu || s, bl = o.blouse || { a: s.c, b: s.b, c: s.c, m: 5 };
    const [skin, dark] = SKIN[(o.skin || 0) % 4], P = d => new Path2D(d);
    x.scale(k, k); x.translate(5, 0); if (o.flip) { x.translate(100, 0); x.scale(-1, 1); }
    x.lineCap = x.lineJoin = 'round';
    const cloth = (path, bx, by, bw, bh, opt) => {
      const t = D.silk.piece(bw * k, bh * k, opt);
      x.save(); x.clip(path); x.drawImage(t, bx, by, bw, bh); x.restore();
    };
    const shade = (path, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, v]) => g.addColorStop(p, v)); x.fillStyle = g; x.fill(path); };
    const stroke = (d, w, col) => { x.lineWidth = w; x.strokeStyle = col; x.stroke(typeof d === 'string' ? P(d) : d); };
    const dot = (a, b, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    const beads = (d, w, gap, col) => { x.setLineDash([.01, gap]); stroke(d, w, col); x.setLineDash([]); };

    /* floor shadow */
    let g = x.createRadialGradient(50, 0, 2, 50, 0, 44); g.addColorStop(0, 'rgba(30,8,6,.42)'); g.addColorStop(1, 'rgba(30,8,6,0)');
    x.save(); x.translate(0, 243); x.scale(1, .13); x.fillStyle = g; x.fillRect(0, -50, 100, 100); x.restore();

    /* pallu falling behind her shoulder */
    const fall = P('M58 41 C70 40 77 49 79 66 C82 94 89 130 90 176 C84 181 73 180 66 175 C66 140 66 100 62 70 Z');
    cloth(fall, 56, 38, 36, 142, { s: { ...pal, c: brd.c }, freq: 26, fold: .75, scale: 1.9, border: .20, seed: 2 });
    shade(fall, 62, 0, 90, 0, [[0, 'rgba(20,0,5,.55)'], [.35, 'rgba(20,0,5,.05)'], [1, 'rgba(20,0,5,.22)']]);
    for (let i = 0; i < 12; i++) stroke(`M${67 + i * 2} ${176.5 + Math.sin(i / 11 * 3.1) * 3} l${i % 2 ? .4 : -.3} 5`, .7, G);

    /* hair behind */
    x.fillStyle = '#1c100e';
    if (o.hair === 1) { x.fill(P('M40 20 C36 36 37 52 41 66 C46 70 56 70 60 64 C64 48 64 34 60 20 Z')); }
    else { x.beginPath(); x.ellipse(60.5, 22, 6.5, 7.2, .2, 0, 7); x.fill(); for (let i = 0; i < 13; i++) { const a = -1.7 + i * .29; dot(60.8 + Math.cos(a) * 6.6, 22 + Math.sin(a) * 7.4, 1.35, i % 4 === 3 ? '#f29a2e' : '#fff8ea'); } }

    /* far arm, resting */
    const arm = (d1, d2, w1, w2) => { stroke(d1, w1, dark); stroke(d2, w2, dark); x.save(); x.translate(-.5, -.2); stroke(d1, w1 - 1, skin); stroke(d2, w2 - .9, skin); x.restore(); };

    /* neck, chest, waist */
    const torso = P('M46.4 29 C46.4 35 46 37.5 41 39.6 C36.5 41.4 34 42.6 32.6 45.6 L36 60 C38.6 69 41 75 40.6 82 L39 92 L62 92 L60 82 C60 74 63 66 65 58 L68 46 C66.6 42.6 63 41.2 59 39.6 C54.4 37.6 53.8 35 53.8 29 Z');
    shade(torso, 34, 0, 68, 0, [[0, dark], [.25, skin], [.62, skin], [1, dark]]);
    x.save(); x.clip(torso); g = x.createRadialGradient(50, 31, 1, 50, 33, 9); g.addColorStop(0, 'rgba(60,20,8,.5)'); g.addColorStop(1, 'rgba(60,20,8,0)'); x.fillStyle = g; x.fillRect(38, 26, 24, 14); x.restore();
    stroke('M50.2 86.6 l.1 1.5', .7, dark); stroke('M42 43.2 C45 43.4 47.6 44.2 49 45.4', .45, 'rgba(90,40,20,.4)');

    /* blouse */
    const blouse = P('M33 44 C36 42 39 41 41.2 40.2 C42 47 45 51.6 50 52.2 C55 51.6 58 47 58.8 40.2 C62 41 66 42.6 68 45.6 L65.4 60 C64.8 66 63.6 69.6 62.6 71.8 C54 74 45 74 38.4 71.6 C37.4 67 36.4 62 35.6 58 Z');
    cloth(blouse, 28, 38, 44, 38, { s: bl, freq: 7, fold: .3, scale: .9, seed: 4 });
    shade(blouse, 34, 0, 66, 0, [[0, 'rgba(20,0,5,.4)'], [.3, 'rgba(255,255,255,.08)'], [.55, 'rgba(20,0,5,.08)'], [1, 'rgba(20,0,5,.4)']]);
    stroke('M41.2 40.2 C42 47 45 51.6 50 52.2 C55 51.6 58 47 58.8 40.2', 1.1, G); stroke('M38.4 71.4 C45 73.8 54 73.8 62.6 71.6', 1.3, G);
    stroke('M40.4 67 C42.5 69 47 69 49.6 66.6', .5, 'rgba(20,0,5,.35)');

    /* skirt with pleats, hem border */
    const skirt = P('M39.6 83.5 C46 86 55 86 61 83.5 C67 92 69.4 102 70 114 C71.6 150 76 196 79.4 238 C70 243.6 30 243.6 20.6 238 C24 196 29 150 30.6 114 C31.2 102 34 92 39.6 83.5 Z');
    cloth(skirt, 18, 82, 64, 162, { s: { ...body, c: brd.c }, freq: 34, fold: .72, scale: 1.9, border: .15, fan: 1, light: 1.4, seed: o.seed || 0 });
    shade(skirt, 20, 0, 80, 0, [[0, 'rgba(15,0,5,.42)'], [.2, 'rgba(15,0,5,0)'], [.4, 'rgba(255,240,220,.09)'], [.72, 'rgba(15,0,5,.04)'], [1, 'rgba(15,0,5,.42)']]);
    x.save(); x.clip(skirt);
    [44, 47.4, 50.6, 53.6].forEach((a, i) => stroke(`M${a} 85 C${a - 1 + i * .3} 130 ${a - 7 + i * 4.4} 190 ${a - 11 + i * 7} 244`, .8, 'rgba(15,0,5,.33)'));
    /* the cloth wrapped over the front of the hips */
    const wrap = P('M61 82 C52 92 40 100 29 118 L27 96 L38 80 Z');
    shade(wrap, 36, 92, 44, 106, [[0, 'rgba(255,235,210,.10)'], [.8, 'rgba(15,0,5,.05)'], [1, 'rgba(15,0,5,.32)']]);
    x.restore();

    /* drape from hip across to the shoulder */
    const drape = P('M36.2 91 C40 84 45.6 76 49.4 66 C52.4 57.6 54.6 48 57.4 40.4 C61.6 39.6 66.6 41.4 69 45.4 C69.6 56 67.4 68 64.6 77 C63.4 83 64 88 66 94 C56 96.4 45 96 36.2 91 Z');
    x.save(); x.shadowColor = 'rgba(20,0,5,.55)'; x.shadowBlur = 2.4 * k; x.shadowOffsetX = -.8 * k; x.fillStyle = body.a; x.fill(drape); x.restore();
    cloth(drape, 32, 38, 40, 60, { s: { ...body }, freq: 21, fold: .75, scale: .8, rot: .52, seed: 5 });
    shade(drape, 40, 60, 70, 74, [[0, 'rgba(255,240,220,.10)'], [.5, 'rgba(15,0,5,0)'], [1, 'rgba(15,0,5,.45)']]);
    const lead = 'M36.6 90 C40.4 83.6 46.2 76 50 66.2 C53 57.8 55.2 48.4 58 41';
    x.save(); x.clip(drape); stroke(lead, 7.4, brd.c); stroke(lead, 7.4, 'rgba(255,220,150,.08)'); x.restore();
    stroke(lead, .7, G); x.save(); x.translate(3.1, .9); stroke(lead, .55, G); x.restore();
    x.save(); x.translate(1.6, .5); beads(lead, 1.15, 2.1, GL); x.restore();

    /* waist belt */
    const belt = 'M39 85.4 C46 88.6 55 88.6 62.4 85.2';
    stroke(belt, 2.7, GD); stroke(belt, 1.9, G); beads(belt, 1, 1.9, GL); dot(50.6, 87.8, 2.3, GD); dot(50.6, 87.8, 1.8, G); dot(50.6, 87.8, .9, '#b3142c');

    /* arms: one rests at her side, one holds the drape */
    arm('M35.6 47.5 C32.4 57 30.2 66 29.4 76', 'M29.4 76 C29 86 31.4 94 34.6 101.6', 7.4, 5.6);
    x.fillStyle = skin; x.fill(P('M32.4 100 C33.4 105 35 110 37.4 114.6 C38.8 115.6 39.6 114.6 39.2 112.6 L40.4 113.6 C41.4 113.6 41.4 112.4 40.8 110.4 C39.8 106 38.4 103 37 99.4 Z'));
    stroke('M36.4 106 L39 112.4', .35, dark);
    const sl = P('M33.4 43.6 C36.6 42 39 43 39.8 46 C39 53 37.4 59 35.6 64.4 L28.6 62 C29.6 55 31 48.4 33.4 43.6 Z');
    cloth(sl, 26, 40, 18, 26, { s: bl, freq: 6, fold: .4, scale: .6, seed: 1 });
    shade(sl, 28, 0, 40, 0, [[0, 'rgba(15,0,5,.35)'], [.4, 'rgba(255,255,255,.1)'], [1, 'rgba(15,0,5,.35)']]); stroke('M28.8 61.4 L35.8 63.8', 1.5, G);
    arm('M67.4 48.6 C70.6 58 72.2 67 72 77', 'M72 77 C69.6 84 65 88.6 58.4 91.4', 7, 5.2);
    x.fillStyle = skin; x.fill(P('M60.4 88.4 C56.6 88.6 53 90 50.8 92.6 C50.4 93.8 51.6 94.2 53 93.4 C52 94.8 52.8 95.8 54.2 95 C57 94.4 60 94 62 92.6 Z'));
    stroke('M53 93.4 L57 91.6', .35, dark);
    const sr = P('M64.4 42.4 C67.6 42.6 70 45.6 71.4 50 C73 55 73.8 60 74.4 64 L67.6 65.6 C66.4 58 65 50 64.4 42.4 Z');
    cloth(sr, 62, 40, 16, 28, { s: body, freq: 14, fold: .7, scale: .5, seed: 3 }); shade(sr, 64, 0, 75, 0, [[0, 'rgba(15,0,5,.1)'], [1, 'rgba(15,0,5,.45)']]);
    stroke('M67.7 65.2 L74.4 63.6', 1.5, G);
    /* bangles */
    [[31.4, 93.6, 5.4, -.32], [32, 95.4, 5.4, -.32], [32.7, 97.2, 5.3, -.32], [63.6, 89.2, 5.2, 1.05], [65, 88.2, 5.2, 1.0], [66.4, 87.1, 5.2, .95]].forEach(([a, b, w, r], i) => { x.save(); x.translate(a + (i < 3 ? 1.1 : 0), b); x.rotate(r); stroke(`M${-w / 2} 0 Q0 1.3 ${w / 2} 0`, 1.35, i % 3 === 1 ? (o.bangle || s.c) : G); x.restore(); });

    /* head */
    x.fillStyle = '#1c100e'; x.beginPath(); x.ellipse(50, 17.8, 9.6, 10.6, 0, 0, 7); x.fill();
    const face = P('M42.2 17 C41.8 24 44 30.4 47.4 33 C49.2 34.3 51 34.3 52.7 33 C56 30.4 58.2 24 57.8 17 C57.4 10.6 54 9 50 9 C46 9 42.6 10.6 42.2 17 Z');
    shade(face, 42, 0, 59, 0, [[0, skin], [.6, skin], [1, dark]]);
    x.fillStyle = '#1c100e'; x.fill(P('M50 8.4 C44 9 41.4 13 41 22 C39.6 15 41 7 50 6.6 C59 7 60.4 15 59 22 C58.6 13 56 9 50 8.4 Z'));
    x.fill(P('M50 8 C46 11 43 14 41.4 21 L40.4 16 L44 8 Z M50 8 C54 11 57 14 58.6 21 L59.6 16 L56 8 Z'));
    [-1, 1].forEach(m => { const e = 50 + m * 3.7; stroke(`M${e - 1.9} 20.8 Q${e} 22.4 ${e + 1.9} 20.8`, .62, '#22120e'); stroke(`M${e - 2.2 * m} 17.8 Q${e + .4 * m} 16.4 ${e + 2.5 * m} 17.7`, .55, '#2a1712'); });
    stroke('M50.2 21 C50.6 23.4 51 24.6 50 25.4', .4, 'rgba(90,40,20,.55)');
    x.fillStyle = '#a3263a'; x.fill(P('M47.6 28.4 C48.8 27.6 49.6 27.6 50 28 C50.4 27.6 51.2 27.6 52.4 28.4 C51.2 30 48.8 30 47.6 28.4 Z'));
    dot(50, 16.2, .75, '#b3142c');
    /* jewels */
    if (o.bride) { stroke('M50 7.2 L50 12.4', .8, G); dot(50, 13, 1.4, G); dot(50, 13, .6, '#b3142c'); beads('M41.6 15.6 C44 10.8 47 9.2 50 8.8 C53 9.2 56 10.8 58.4 15.6', 1.1, 1.7, G); }
    [41.6, 58.4].forEach(a => { dot(a, 24.6, 1.25, G); stroke(`M${a - 1.7} 28.6 Q${a} 25 ${a + 1.7} 28.6 Z`, .9, G); x.fillStyle = G; x.fill(P(`M${a - 1.7} 28.6 Q${a} 25 ${a + 1.7} 28.6 Z`)); beads(`M${a - 1.5} 29.7 L${a + 1.6} 29.7`, .9, 1.02, GL); });
    const n1 = 'M44.8 37.4 C46.4 41.4 53.6 41.4 55.2 37.4'; stroke(n1, 2.3, GD); stroke(n1, 1.7, G); beads(n1, .95, 1.6, GL);
    dot(50, 42, 1.5, G); dot(50, 42, .75, o.gem || '#b3142c');
    if (o.bride || o.long) { const n2 = 'M43 39.6 C43.4 52 47 59 50 60.4 C53 59 56.2 52 57 39.8'; stroke(n2, .7, GD); beads(n2, 1.25, 1.65, G); dot(50, 61.4, 2, G); dot(50, 61.4, 1, '#b3142c'); }
    return c;
  };
})();
