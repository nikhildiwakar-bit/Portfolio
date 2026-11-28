# KAFFA — Premium Coffee Brand Website

Static, dependency-free site (HTML / CSS / vanilla JS). Open `index.html` or serve the folder:

    python3 -m http.server 8000

- `index.html` — Home, Our Coffee (search + filters + sort), Best Sellers, About, Coffee Menu, Reviews, Contact, Footer
- `product.html?id=<slug>` — product detail page (size, grind, qty, add to cart)
- `js/data.js` — products, reviews, menu (edit prices/currency here)
- Cart is persisted in `localStorage`; checkout is a demo.
