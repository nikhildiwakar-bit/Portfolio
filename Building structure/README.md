# D Restaurant

A 3D website for D Restaurant. Open `index.html` in a browser; there is nothing to install or build.

- **Your details, tables, menu and prices:** `js/config.js`. Set `whatsapp` to your number (country code, digits only) and bookings open as a ready WhatsApp message. Set `sample` to `false` once your real details are in.
- **Look of the panels:** `css/style.css`
- **3D:** `js/textures.js` (surfaces), `js/world.js` (sky, lake, trees), `js/building.js` (the house and furniture), `js/app.js` (camera, panels, booking)

Table availability comes from `config.js`, not from a live booking system. To go online, upload this folder to any static host.
Uses three.js r159 (MIT), included in `vendor/`.
