# Shakers 'n' Juicers — website

React + TypeScript + Tailwind + React Three Fiber + GSAP + Framer Motion + Lucide.

```bash
npm install
npm run dev      # local dev
npm run build    # builds the deployable site into ../juice/
```

Live build is served from `/juice/` (GitHub Pages).

## Editing content
Everything editable is in `src/data/content.ts`:
- **Prices** – `PRICES` (set a number to replace "₹ —"). No prices were invented.
- **Opening hours** – `HOURS`.
- **Google reviews link / Instagram** – `BRAND.googleReviewsUrl`, `BRAND.instagramUrl`.
- **Photos** – drop files in `public/images/` and reference them in `PRODUCTS` / `GALLERY`.
- WhatsApp number (`BRAND.whatsapp`) is assumed to be the shop phone — change if different.
