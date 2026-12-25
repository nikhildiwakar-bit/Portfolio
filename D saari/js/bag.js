/* One bag and one wishlist for the whole page. A demo: nothing is saved, nothing can be paid. */
(function () {
  const { $, el } = D, bag = new Map(), wish = new Map(), dlg = $('#drawer'); let view = 'bag';
  const count = () => [...bag.values()].reduce((n, i) => n + i.n, 0), total = () => [...bag.values()].reduce((n, i) => n + i.n * i.price, 0);
  function badges() {
    $('#bagN').textContent = count(); $('#wishN').textContent = wish.size;
    D.$$('[data-wish]').forEach(b => b.setAttribute('aria-pressed', wish.has(b.dataset.wish)));
  }
  let tt; D.toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); };
  D.add = (id, name, price, s, note) => { const i = bag.get(id); if (i) i.n++; else bag.set(id, { id, name, price: Math.round(price), s, note, n: 1 }); badges(); D.toast(name + ' is in your bag'); };
  D.addSaree = s => D.add(s.id, s.name, s.price, s, s.kind + ' silk');
  D.wish = s => { const had = wish.delete(s.id); if (!had) wish.set(s.id, s); badges(); D.toast(had ? s.name + ' removed from wishlist' : s.name + ' saved to wishlist'); };
  function draw() {
    const list = $('#dList'); list.innerHTML = ''; $('#dTitle').textContent = view === 'bag' ? 'Your bag' : 'Your wishlist';
    const items = [...(view === 'bag' ? bag : wish).values()];
    if (!items.length) list.append(el(`<p class="empty">${view === 'bag' ? 'Your bag is empty. Add a saree and it shows up here.' : 'Nothing saved yet. Tap a heart on any saree.'}</p>`));
    for (const i of items) {
      const s = i.s || i, r = el(`<div class="line"><img alt="" src="${D.silk.thumb(s)}"><div><b>${D.esc(i.name)}</b><small>${i.note || s.kind + ' silk'}</small><span>${D.rupee(i.price)}</span></div><div class="qty"></div></div>`), q = $('.qty', r);
      if (view === 'bag') {
        q.append(el(`<button aria-label="One less ${D.esc(i.name)}">−</button>`), el(`<b>${i.n}</b>`), el(`<button aria-label="One more ${D.esc(i.name)}">+</button>`));
        q.children[0].onclick = () => { if (--i.n < 1) bag.delete(i.id); badges(); draw(); }; q.children[2].onclick = () => { i.n++; badges(); draw(); };
      } else { q.append(el('<button class="mini">Add to bag</button>'), el(`<button aria-label="Remove ${D.esc(i.name)}">×</button>`)); q.children[0].onclick = () => D.addSaree(i); q.children[1].onclick = () => { D.wish(i); draw(); }; }
      list.append(r);
    }
    $('#dFoot').hidden = view !== 'bag' || !items.length; $('#dTotal').textContent = D.rupee(total());
  }
  D.openDrawer = v => { view = v; draw(); dlg.showModal(); };
  $('#bagBtn').onclick = () => D.openDrawer('bag'); $('#wishBtn').onclick = () => D.openDrawer('wish');
  $('#dClear').onclick = () => { bag.clear(); badges(); draw(); };
  D.$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  D.bagState = () => ({ count: count(), total: total() });
})();
