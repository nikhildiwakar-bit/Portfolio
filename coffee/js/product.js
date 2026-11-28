/* Product detail page */
boot();
const id = new URLSearchParams(location.search).get('id');
const p = getP(id);
const root = $('#pp');
if (!p) {
  root.innerHTML = `<div class="empty" style="padding:120px 0">Coffee not found. <a class="btn sm dark" href="index.html#coffee">Browse all coffee</a></div>`;
  $('#related').parentElement.parentElement.remove();
} else {
  document.title = `${p.name} — KAFFA Specialty Coffee`;
  $('meta[name=description]').content = p.desc;
  let size = '250g', grind = 'Whole bean', qty = 1;
  const grinds = ['Whole bean', 'Espresso', 'Moka pot', 'Filter / V60', 'French press'];
  const brew = { 1: 'V60 or Chemex at 93–95°C, 1:16 ratio, 3 minutes. Pour in slow circles to highlight florals.', 2: 'AeroPress or filter at 92°C, 1:15 ratio. Sweet and forgiving across methods.', 3: 'Espresso 1:2 in 28s, or French press at 94°C for 4 minutes.', 4: 'Espresso 1:2 in 27s — superb in milk drinks. Also excellent in a moka pot.', 5: 'Espresso 1:2 in 25s at 94°C. Bold; add milk or enjoy as a ristretto.' }[p.roast];
  const imgs = [null, window.IMG.beans, window.IMG.pour];
  let cur = 0;
  const price = () => money(p.price * SIZES[size].mult * qty);
  root.innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> / <a href="index.html#coffee">Our Coffee</a> / ${esc(p.cat)} / <span>${esc(p.name)}</span></nav>
    <div class="pp">
      <div class="gallery reveal"><div class="g-main" id="gMain"></div>
        <div class="thumbs">${imgs.map((s, i) => `<button data-i="${i}" class="${i === 0 ? 'on' : ''}" aria-label="View ${i + 1}">${s ? `<img data-fb src="${s}" alt="" loading="lazy">` : bagSVG(p.color, p.name)}</button>`).join('')}</div></div>
      <div class="pinfo reveal" style="--d:.1s">
        <span class="eyebrow">${esc(p.cat)}</span><h1>${esc(p.name)}</h1>${stars(p.rating, p.reviews)}
        <div class="price" id="price">${price()}</div>
        <p class="desc">${esc(p.desc)}</p>
        <div class="notes" style="margin-top:18px">${p.notes.map(n => `<span>${n}</span>`).join('')}</div>
        <div class="opt"><h6>Size</h6><div class="opts" id="sizes">${Object.keys(SIZES).map(s => `<button class="${s === size ? 'on' : ''}" data-s="${s}">${s}</button>`).join('')}</div></div>
        <div class="opt"><h6>Grind</h6><div class="opts" id="grinds">${grinds.map(g => `<button class="${g === grind ? 'on' : ''}" data-g="${g}">${g}</button>`).join('')}</div></div>
        <div class="buy"><div class="qty"><button id="qm" aria-label="Decrease quantity">−</button><span id="qv">1</span><button id="qp" aria-label="Increase quantity">+</button></div>
          <button class="btn" id="addBtn">Add to Cart ${ICON.arrow}</button></div>
        <div class="perks"><div>🚚 Free shipping over ${money(FREE_SHIP)}</div><div>🔥 Roasted to order</div><div>↩ 30-day guarantee</div></div>
        <div class="specs"><div><span>Origin</span><b>${esc(p.origin)}</b></div><div><span>Process</span><b>${esc(p.process)}</b></div><div><span>Altitude</span><b>${esc(p.altitude)}</b></div><div><span>Roast</span>${roastMeter(p.roast)}</div></div>
        <div style="margin-top:20px"><details open><summary>Brewing recommendation</summary><p>${brew}</p></details>
        <details><summary>Shipping &amp; freshness</summary><p>Every bag is roasted after you order and ships within 48 hours in a one-way degassing valve bag. Best enjoyed within 6 weeks of the roast date.</p></details>
        <details><summary>Sourcing</summary><p>Purchased through direct-trade relationships at premiums well above fair-trade minimums, with full traceability to the farm.</p></details></div>
      </div>
    </div>`;
  observeReveals();
  const main = $('#gMain');
  const showMain = () => { main.innerHTML = imgs[cur] ? `<img data-fb src="${imgs[cur]}" alt="${esc(p.name)} lifestyle"><div style="position:absolute;inset:0;background:linear-gradient(transparent 60%,rgba(0,0,0,.25))"></div>` : bagSVG(p.color, p.name, size.toUpperCase()); main.querySelector('img')?.addEventListener('error', e => e.target.remove()); };
  showMain();
  $$('.thumbs img').forEach(i => i.addEventListener('error', () => i.remove()));
  $('.thumbs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cur = +b.dataset.i; $$('.thumbs button').forEach(x => x.classList.toggle('on', x === b)); showMain(); });
  const upd = () => { $('#price').textContent = price(); $('#qv').textContent = qty; };
  $('#sizes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; size = b.dataset.s; $$('#sizes button').forEach(x => x.classList.toggle('on', x === b)); if (!imgs[cur]) showMain(); upd(); });
  $('#grinds').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; grind = b.dataset.g; $$('#grinds button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#qm').onclick = () => { qty = Math.max(1, qty - 1); upd(); };
  $('#qp').onclick = () => { qty = Math.min(20, qty + 1); upd(); };
  $('#addBtn').onclick = () => { Cart.add(p.id, { size, grind, qty }); Cart.open(); };
  $('#related').innerHTML = PRODUCTS.filter(x => x.id !== p.id).sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat) || b.rating - a.rating).slice(0, 4).map((x, i) => cardHTML(x, i)).join('');
}
