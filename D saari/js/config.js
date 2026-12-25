/* Change the house name here and it changes everywhere: logo, silk, footer, text. */
window.D = {
  brand: { name: 'D Saari', stitched: 'D SAARI', year: 2026, demo: true },
  rupee: n => '₹' + Math.round(n).toLocaleString('en-IN'),
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  phone: () => innerWidth < 760 || innerHeight > innerWidth
};
