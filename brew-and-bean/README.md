# Brew & Bean

Premium coffee shop site — React, Tailwind CSS, Framer Motion, lucide-react.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

- Content (products, menu, hours, reviews, promo code) lives in `src/data/content.js`.
- Cart state (`src/context/CartContext.jsx`) persists in localStorage; promo code `BEAN20` = 20% off.
- Photos are Unsplash hotlinks; each sits on an SVG illustration (`CoffeeArt`) that shows if a photo fails to load. Swap URLs in `content.js`.
- Checkout is a demo: it clears the cart and says so. The map is a placeholder with a link to Google Maps.
