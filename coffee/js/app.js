/* KAFFA — shared app logic (chrome, cart, reveal, helpers) */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => window.CURRENCY + n.toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isHome = !!document.body.dataset.home;
const H = isHome ? '' : 'index.html';
const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 14 6-6 6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
const stars = (r, n) => `<span class="stars" aria-label="Rated ${r} out of 5">${'★'.repeat(Math.round(r))}${'☆'.repeat(5 - Math.round(r))}${n ? `<small>${r.toFixed(1)} (${n})</small>` : ''}</span>`;
const roastMeter = r => `<div class="roast-meter" title="Roast level">Roast ${[1, 2, 3, 4, 5].map(i => `<i class="${i <= r ? 'on' : ''}"></i>`).join('')}</div>`;
const getP = id => PRODUCTS.find(p => p.id === id);

/* ---------- Chrome ---------- */
function renderChrome() {
  $('#site-header').outerHTML = `
  <header class="header ${isHome ? '' : 'solid'}" id="header">
    <div class="container nav">
      <a href="${H || '#top'}" class="logo" aria-label="KAFFA home"><i></i>KAFFA</a>
      <ul class="menu" id="menu">
        <li><a href="${H}#top">Home</a></li><li><a href="${H}#coffee">Our Coffee</a></li><li><a href="${H}#best">Best Sellers</a></li>
        <li><a href="${H}#about">About</a></li><li><a href="${H}#coffee-menu">Menu</a></li><li><a href="${H}#reviews">Reviews</a></li><li><a href="${H}#contact">Contact</a></li>
      </ul>
      <div class="actions">
        <a class="icon-btn" href="${H}#coffee" aria-label="Search coffee" data-focus-search>${ICON.search}</a>
        <button class="icon-btn" id="cartBtn" aria-label="Open cart">${ICON.bag}<span class="badge-count" id="cartCount">0</span></button>
        <button class="icon-btn burger" id="burger" aria-label="Toggle menu" aria-expanded="false"><span></span><span></span><span></span></button>
      </div>
    </div>
  </header>`;
  $('#site-footer').outerHTML = `
  <footer class="footer">
    <div class="container">
      <div class="news reveal">
        <div><span class="eyebrow">The Kaffa Letter</span><h3>Fresh roasts, brewing guides &amp; <em style="color:var(--gold)">10% off</em> your first order.</h3></div>
        <form id="newsForm" novalidate><input type="email" placeholder="Your email address" aria-label="Email address" required><button class="btn sm" type="submit">Subscribe</button></form>
      </div>
      <div class="fgrid">
        <div><a class="logo" href="${H || '#top'}"><i></i>KAFFA</a><p class="about-t">Small-batch specialty coffee, ethically sourced from the world's finest highlands and roasted fresh to order since 2014.</p></div>
        <div><h5>Explore</h5><ul><li><a href="${H}#coffee">Our Coffee</a></li><li><a href="${H}#best">Best Sellers</a></li><li><a href="${H}#coffee-menu">Coffee Menu</a></li><li><a href="${H}#about">Our Story</a></li></ul></div>
        <div><h5>Support</h5><ul><li><a href="${H}#contact">Contact</a></li><li><a href="${H}#reviews">Reviews</a></li><li><a href="#" data-toast="Free shipping on orders over ${money(FREE_SHIP)}">Shipping</a></li><li><a href="#" data-toast="30-day freshness guarantee">Returns</a></li></ul></div>
        <div><h5>Visit</h5><ul><li>128 Brew Lane, Bandra West</li><li>Mumbai 400050</li><li>Daily · 7am – 10pm</li><li><a href="mailto:hello@kaffa.coffee">hello@kaffa.coffee</a></li></ul></div>
      </div>
      <div class="fbottom"><span>© <span id="yr"></span> Kaffa Coffee Roasters. All rights reserved.</span><span>Crafted with care · Roasted fresh</span></div>
    </div>
  </footer>
  <div class="overlay" id="overlay"></div>
  <aside class="drawer" id="drawer" aria-label="Shopping cart" aria-hidden="true">
    <header><h3>Your Cart</h3><button class="icon-btn" id="closeCart" aria-label="Close cart" style="color:var(--roast)">${ICON.close}</button></header>
    <div class="ship" id="shipMsg"></div>
    <div class="lines" id="lines"></div>
    <footer id="cartFoot"></footer>
  </aside>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <button class="totop" id="toTop" aria-label="Back to top">${ICON.up}</button>`;
  $('#yr').textContent = new Date().getFullYear();
}

/* ---------- Cart ---------- */
const Cart = {
  items: [],
  load() { try { this.items = JSON.parse(localStorage.getItem('kaffa_cart') || '[]').filter(i => getP(i.id)); } catch { this.items = []; } },
  save() { try { localStorage.setItem('kaffa_cart', JSON.stringify(this.items)); } catch {} },
  unit(i) { return +(getP(i.id).price * SIZES[i.size].mult).toFixed(2); },
  count() { return this.items.reduce((a, i) => a + i.qty, 0); },
  total() { return this.items.reduce((a, i) => a + this.unit(i) * i.qty, 0); },
  add(id, { size = '250g', grind = 'Whole bean', qty = 1 } = {}) {
    const key = [id, size, grind].join('|');
    const ex = this.items.find(i => i.key === key);
    ex ? ex.qty += qty : this.items.push({ key, id, size, grind, qty });
    this.save(); this.render(); toast(`${getP(id).name} added to cart`);
    const b = $('#cartCount'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  },
  change(key, d) { const i = this.items.find(i => i.key === key); if (!i) return; i.qty += d; if (i.qty < 1) return this.remove(key); this.save(); this.render(); },
  remove(key) { this.items = this.items.filter(i => i.key !== key); this.save(); this.render(); },
  render() {
    const c = this.count(), badge = $('#cartCount');
    badge.textContent = c; badge.classList.toggle('on', c > 0);
    const t = this.total(), left = FREE_SHIP - t;
    $('#shipMsg').innerHTML = left > 0
      ? `Add <b>${money(left)}</b> more for <b>free shipping</b><div class="bar"><i style="width:${Math.min(100, t / FREE_SHIP * 100)}%"></i></div>`
      : `🎉 You've unlocked <b>free shipping</b><div class="bar"><i style="width:100%"></i></div>`;
    $('#lines').innerHTML = this.items.length ? this.items.map(i => { const p = getP(i.id); return `
      <div class="cl"><a class="th" href="product.html?id=${p.id}">${bagSVG(p.color, p.name, i.size.toUpperCase())}</a>
        <div><h4>${esc(p.name)}</h4><small>${i.size} · ${esc(i.grind)}</small>
          <div class="qty"><button data-q="-1" data-k="${i.key}" aria-label="Decrease">−</button><span>${i.qty}</span><button data-q="1" data-k="${i.key}" aria-label="Increase">+</button></div></div>
        <div><div class="lp">${money(this.unit(i) * i.qty)}</div><button class="rm" data-rm="${i.key}">Remove</button></div></div>`; }).join('')
      : `<div class="cart-empty"><h4>Your cart is empty</h4><p>Discover our freshly roasted coffees.</p><br><a class="btn sm dark" href="${H}#coffee" data-close>Shop Coffee</a></div>`;
    $('#cartFoot').innerHTML = this.items.length ? `
      <div class="sub"><span>Subtotal</span><span>${money(t)}</span></div><small>Taxes calculated and shipping applied at checkout.</small>
      <button class="btn" id="checkout">Checkout ${ICON.arrow}</button>` : '';
  },
  open() { $('#drawer').classList.add('on'); $('#overlay').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; },
  close() { $('#drawer').classList.remove('on'); $('#overlay').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }
};
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- Shared product card ---------- */
function cardHTML(p, i = 0, rank) {
  return `<article class="card" style="animation-delay:${Math.min(i, 8) * .06}s">
    <a class="card-img" href="product.html?id=${p.id}" aria-label="${esc(p.name)} details">
      ${p.badge ? `<span class="tag">${p.badge}</span>` : ''}${rank ? `<span class="rank">0${rank}</span>` : ''}
      ${bagSVG(p.color, p.name)}
    </a>
    <div class="card-body">
      <span class="cat">${p.cat}</span><h3><a href="product.html?id=${p.id}">${esc(p.name)}</a></h3>
      <span class="origin">${esc(p.origin)}</span>${stars(p.rating, p.reviews)}
      <div class="notes">${p.notes.map(n => `<span>${n}</span>`).join('')}</div>${roastMeter(p.roast)}
      <div class="price-row"><span class="price">${money(p.price)}</span>
        <button class="add" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">${ICON.plus}</button></div>
    </div></article>`;
}

/* ---------- Global behaviours ---------- */
let revIO;
function observeReveals() {
  revIO = revIO || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revIO.unobserve(en.target); } }), { threshold: .08, rootMargin: '0px 0px -4% 0px' });
  $$('.reveal:not(.in),.frame:not(.in)').forEach(el => revIO.observe(el));
}
function initGlobal() {
  const header = $('#header'); let lastY = 0;
  const onScroll = () => {
    const y = scrollY; header.classList.toggle('scrolled', y > 40);
    header.classList.toggle('hide', y > 500 && y > lastY + 4 && !$('#menu').classList.contains('open'));
    if (y < lastY - 4) header.classList.remove('hide');
    lastY = y; $('#toTop').classList.toggle('on', y > 800);
    const bg = $('.hero-bg'); if (bg && y < innerHeight * 1.2) bg.style.transform = `translateY(${y * .25}px) scale(1.05)`;
  };
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true }); onScroll();
  $('#toTop').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  const burger = $('#burger'), menu = $('#menu');
  const closeMenu = () => { burger.classList.remove('open'); menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  burger.onclick = () => { const o = burger.classList.toggle('open'); menu.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; };
  $$('#menu a').forEach(a => a.addEventListener('click', closeMenu));
  $('#cartBtn').onclick = () => Cart.open(); $('#closeCart').onclick = () => Cart.close(); $('#overlay').onclick = () => Cart.close();
  addEventListener('keydown', e => { if (e.key === 'Escape') { Cart.close(); closeMenu(); } });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-add],[data-q],[data-rm],#checkout,[data-close],[data-toast]'); if (!t) return;
    if (t.dataset.add) Cart.add(t.dataset.add);
    else if (t.dataset.q) Cart.change(t.dataset.k, +t.dataset.q);
    else if (t.dataset.rm) Cart.remove(t.dataset.rm);
    else if (t.dataset.close !== undefined) Cart.close();
    else if (t.dataset.toast) { e.preventDefault(); toast(t.dataset.toast); }
    else if (t.id === 'checkout') { Cart.items = []; Cart.save(); Cart.render(); Cart.close(); toast('Thank you! Demo checkout — no payment taken.'); }
  });
  $('#newsForm').addEventListener('submit', e => {
    e.preventDefault(); const i = e.target.querySelector('input');
    if (!/^\S+@\S+\.\S+$/.test(i.value)) { i.focus(); return toast('Please enter a valid email'); }
    i.value = ''; toast('Welcome to the Kaffa family ☕');
  });
  observeReveals();
  // active nav link on scroll
  if (isHome) {
    const links = $$('#menu a'), secs = links.map(a => $(a.getAttribute('href').replace(H, ''))).filter(Boolean);
    const so = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(s => so.observe(s));
  }
  $$('img[data-fb]').forEach(img => img.addEventListener('error', () => img.remove()));
}
function boot() {
  renderChrome(); Cart.load(); Cart.render(); initGlobal();
  addEventListener('load', () => setTimeout(() => document.body.classList.add('loaded'), 500));
  setTimeout(() => document.body.classList.add('loaded'), 2200);
}
