const u = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`

const local = (name) => `${import.meta.env.BASE_URL}images/${name}`

// Local photos ship with the site; the rest are Unsplash links with an illustrated fallback.
export const images = {
  hero: local('cafe-interior.webp'),
  story1: u('photo-1447933601403-0c6688de566e', 1000),
  story2: u('photo-1509042239860-f550ce710b93', 900),
  offer: local('cafe-beans-cups.webp'),
  visit: local('cafe-interior.webp'),
}

export const navLinks = [
  { label: 'Home', href: '#home' },
  { label: 'Menu', href: '#menu' },
  { label: 'Our Story', href: '#story' },
  { label: 'Coffee', href: '#coffee' },
  { label: 'Contact', href: '#contact' },
]

export const products = [
  { id: 'espresso', name: 'Signature Espresso', price: 3.5, tag: 'Bold · Chocolatey', art: 'espresso',
    img: u('photo-1510707577719-ae7c14805e3a', 800),
    description: 'A velvety double shot with dark cocoa, toasted hazelnut and a lingering caramel finish.' },
  { id: 'cappuccino', name: 'Classic Cappuccino', price: 4.75, tag: 'Silky · Balanced', art: 'cappuccino',
    img: u('photo-1572442388796-11668a67e53d', 800),
    description: 'Equal parts espresso, steamed milk and cloud-like microfoam, dusted with Madagascan cocoa.' },
  { id: 'caramel-latte', name: 'Caramel Latte', price: 5.25, tag: 'Sweet · Creamy', art: 'latte',
    img: u('photo-1461023058943-07fcbe16d735', 800),
    description: 'House-made salted caramel folded into smooth espresso and silky steamed milk.' },
  { id: 'cold-brew', name: 'Slow Cold Brew', price: 4.95, tag: 'Smooth · Refreshing', art: 'cold',
    img: u('photo-1517701604599-bb29b565090c', 800),
    description: 'Steeped for 18 hours and served over crystal ice — low acidity, naturally sweet.' },
]

export const experience = [
  { icon: 'Flame', title: 'Freshly Roasted Beans', text: 'Roasted in small batches every morning, so every cup tastes the way the farmer intended.' },
  { icon: 'Coffee', title: 'Handcrafted Coffee', text: 'Our baristas dial in every shot by hand — no shortcuts, no automation, just craft.' },
  { icon: 'Leaf', title: 'Quality Ingredients', text: 'Single-origin beans, local dairy and syrups made in-house from real vanilla and cane sugar.' },
  { icon: 'Armchair', title: 'Cozy Atmosphere', text: 'Warm light, worn leather and good music. Stay for one cup, or the whole afternoon.' },
]

export const menu = [
  { id: 'espresso', title: 'Espresso', note: 'Pulled on a 9-bar lever machine',
    items: [
      { name: 'Espresso', desc: 'Single or double shot of our house blend', price: 3.0 },
      { name: 'Ristretto', desc: 'Short, sweet and concentrated', price: 3.25 },
      { name: 'Macchiato', desc: 'Espresso marked with velvet milk foam', price: 3.75 },
      { name: 'Cortado', desc: 'Equal parts espresso and warm milk', price: 4.0 },
    ] },
  { id: 'hot', title: 'Hot Coffee', note: 'Served in hand-glazed ceramics',
    items: [
      { name: 'Cappuccino', desc: 'Espresso, steamed milk, deep microfoam', price: 4.75 },
      { name: 'Flat White', desc: 'Double ristretto with silky textured milk', price: 4.75 },
      { name: 'Caramel Latte', desc: 'Salted caramel, espresso, steamed milk', price: 5.25 },
      { name: 'Pour Over', desc: 'Single-origin, brewed to order', price: 5.5 },
    ] },
  { id: 'iced', title: 'Iced Coffee', note: 'Over hand-cut ice',
    items: [
      { name: 'Slow Cold Brew', desc: '18-hour steep, low acidity', price: 4.95 },
      { name: 'Iced Vanilla Latte', desc: 'Madagascan vanilla, espresso, cold milk', price: 5.25 },
      { name: 'Espresso Tonic', desc: 'Double shot over tonic and orange peel', price: 5.5 },
      { name: 'Nitro Cold Brew', desc: 'Cascading, creamy and unsweetened', price: 5.75 },
    ] },
  { id: 'specialty', title: 'Specialties', note: 'Seasonal and signature creations',
    items: [
      { name: 'Honey Lavender Latte', desc: 'Wildflower honey and dried lavender', price: 5.95 },
      { name: 'Spanish Latte', desc: 'Sweetened condensed milk, double espresso', price: 5.75 },
      { name: 'Affogato', desc: 'Vanilla gelato drowned in hot espresso', price: 6.25 },
      { name: 'Maple Cinnamon Oat', desc: 'Oat milk, maple, cinnamon, espresso', price: 5.95 },
    ] },
]

export const testimonials = [
  { name: 'Amelia Hart', role: 'Freelance designer', rating: 5,
    text: 'The best cappuccino I have had outside of Italy. The foam is unreal, and the room makes me want to stay all day.' },
  { name: 'Daniel Okafor', role: 'Architect', rating: 5,
    text: 'I bought a bag of the house blend after one cup. Fresh, balanced, and the team genuinely knows their beans.' },
  { name: 'Sofia Marquez', role: 'Weekend regular', rating: 5,
    text: 'Their cold brew is smooth and never bitter. It is my Saturday ritual — and the staff remember my order.' },
]

export const hours = [
  { days: 'Monday – Friday', time: '7:00 AM – 7:00 PM', open: [7, 19], on: [1, 2, 3, 4, 5] },
  { days: 'Saturday', time: '8:00 AM – 8:00 PM', open: [8, 20], on: [6] },
  { days: 'Sunday', time: '8:00 AM – 5:00 PM', open: [8, 17], on: [0] },
]

export const PROMO = { code: 'BEAN20', percent: 20 }
