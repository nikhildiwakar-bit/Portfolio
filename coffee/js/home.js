/* Home page logic */
boot();

// hero art + marquee
$('#heroArt').innerHTML = bagSVG('#c98b4b', 'Ethiopia Yirgacheffe');
const words = ['Single Origin', 'Roasted Fresh', 'Ethically Sourced', 'Small Batch', 'Direct Trade', 'Crafted with Care'];
$('#marq').innerHTML = [...words, ...words, ...words, ...words].map(w => `<span>${w} <b>✦</b></span>`).join('');

// shop: search / filter / sort
const cats = ['All', ...new Set(PRODUCTS.map(p => p.cat))];
const state = { cat: 'All', q: '', sort: 'feat' };
$('#chips').innerHTML = cats.map(c => `<button class="chip ${c === 'All' ? 'on' : ''}" data-cat="${c}" aria-pressed="${c === 'All'}">${c}</button>`).join('');
function renderShop() {
  const q = state.q.trim().toLowerCase();
  let list = PRODUCTS.filter(p => (state.cat === 'All' || p.cat === state.cat) &&
    (!q || [p.name, p.origin, p.cat, p.desc, ...p.notes].join(' ').toLowerCase().includes(q)));
  const s = { pa: (a, b) => a.price - b.price, pd: (a, b) => b.price - a.price, rt: (a, b) => b.rating - a.rating, rl: (a, b) => a.roast - b.roast }[state.sort];
  if (s) list = list.slice().sort(s);
  $('#grid').innerHTML = list.length ? list.map((p, i) => cardHTML(p, i)).join('') : `<div class="empty">No coffees match “${esc(state.q)}”. Try another flavour.</div>`;
}
$('#chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  state.cat = b.dataset.cat; $$('.chip').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); }); renderShop();
});
$('#q').addEventListener('input', e => { state.q = e.target.value; renderShop(); });
$('#sort').addEventListener('change', e => { state.sort = e.target.value; renderShop(); });
document.addEventListener('click', e => { if (e.target.closest('[data-focus-search]')) setTimeout(() => $('#q').focus({ preventScroll: true }), 700); });
renderShop();

// best sellers
$('#bestGrid').innerHTML = PRODUCTS.filter(p => p.best).sort((a, b) => b.reviews - a.reviews).map((p, i) => cardHTML(p, i, i + 1)).join('');

// reviews
$('#revGrid').innerHTML = REVIEWS.map((r, i) => `<figure class="rev reveal" style="--d:${(i % 3) * .1}s">${stars(r.stars)}<p>${esc(r.text)}</p>
  <figcaption class="who"><span class="avatar">${r.name[0]}</span><div><b>${esc(r.name)}</b><span>${esc(r.role)}</span></div></figcaption></figure>`).join('');

// menu explorer
$('#drinks').innerHTML = DRINKS.map((d, i) => `<li><button data-d="${d.id}" class="${i === 0 ? 'on' : ''}"><span class="n">0${i + 1}</span><h4>${d.name}</h4><span class="dots"></span><span class="p">${money(d.price)}<span class="sz">${d.size}</span></span></button></li>`).join('');
function showDrink(id) {
  const d = DRINKS.find(x => x.id === id);
  $('#stage').innerHTML = `${cupSVG(d.layers)}<h3>${d.name}</h3><p>${d.desc}</p><div class="ing">${d.ing.map(i => `<span>${i}</span>`).join('')}</div>`;
  $$('#drinks button').forEach(b => b.classList.toggle('on', b.dataset.d === id));
}
$('#drinks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showDrink(b.dataset.d); });
$('#drinks').addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b && !b.classList.contains('on') && matchMedia('(hover:hover)').matches) showDrink(b.dataset.d); });
showDrink('espresso');

// counters
const co = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting) return; co.unobserve(en.target);
  const el = en.target, end = +el.dataset.count, t0 = performance.now();
  const tick = t => { const k = Math.min(1, (t - t0) / 1800); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + (end === 85 ? 'K+' : '+'); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), { threshold: .6 });
$$('[data-count]').forEach(el => co.observe(el));

// contact form
$('#contactForm').addEventListener('submit', e => {
  e.preventDefault(); let ok = true;
  [['#cn', v => v.trim().length > 1], ['#ce', v => /^\S+@\S+\.\S+$/.test(v)], ['#cm', v => v.trim().length > 4]].forEach(([s, f]) => {
    const el = $(s), good = f(el.value); el.parentElement.classList.toggle('err', !good); if (!good) ok = false;
  });
  if (!ok) return toast('Please complete the highlighted fields');
  e.target.reset(); toast('Message sent — we\'ll be in touch within a day!');
});
$$('#contactForm input,#contactForm textarea').forEach(el => el.addEventListener('input', () => el.parentElement.classList.remove('err')));

// JSON-LD for products (SEO)
const ld = document.createElement('script'); ld.type = 'application/ld+json';
ld.textContent = JSON.stringify(PRODUCTS.map(p => ({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc, category: p.cat,
  aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviews }, offers: { '@type': 'Offer', priceCurrency: 'USD', price: p.price, availability: 'https://schema.org/InStock' } })));
document.head.appendChild(ld);
