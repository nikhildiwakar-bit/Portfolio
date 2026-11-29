/**
 * ALL EDITABLE CONTENT LIVES HERE.
 * Anything marked TODO is not yet verified — fill it in when you have the real value.
 */

export const BRAND = {
  name: "Shakers 'n' Juicers",
  tagline: 'Fresh juices · Shakes · Cold beverages',
  phoneDisplay: '+91 99749 91010',
  phoneTel: '+919974991010',
  /** wa.me needs digits only. Assumes the shop number is on WhatsApp — change if it isn't. */
  whatsapp: '919974991010',
  addressLines: ['Shop No. G-7, Times Corner,', 'VIP Road, Near SMC Garden,', 'Vesu, Surat, Gujarat 395007, India.'],
  addressOneLine: "Shakers 'n' Juicers, Shop No. G-7, Times Corner, VIP Road, Near SMC Garden, Vesu, Surat, Gujarat 395007, India",
  priceRange: '₹1 – ₹200 per person',
  rating: 3.1,
  ratingCount: 106,
  /** TODO: paste the shop's exact Google "reviews" link here when you have it. Until then we link to the Google Maps listing search. */
  googleReviewsUrl: '',
  /** TODO: add Instagram / Facebook URLs when available. Leave empty to hide. */
  instagramUrl: '',
}

const q = encodeURIComponent(BRAND.addressOneLine)
export const LINKS = {
  mapEmbed: `https://www.google.com/maps?q=${q}&output=embed`,
  directions: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  mapListing: `https://www.google.com/maps/search/?api=1&query=${q}`,
  reviews: BRAND.googleReviewsUrl || `https://www.google.com/maps/search/?api=1&query=${q}`,
  tel: `tel:${BRAND.phoneTel}`,
  whatsapp: (text: string) => `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`,
}

export const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'menu', label: 'Our Menu' },
  { id: 'about', label: 'About Us' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'location', label: 'Location' },
  { id: 'contact', label: 'Contact' },
] as const

export type CategoryId = 'juices' | 'shakes' | 'special' | 'cold' | 'creams'

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'juices', label: 'Fresh Juices' },
  { id: 'shakes', label: 'Fruit Shakes' },
  { id: 'special', label: 'Special Shakes' },
  { id: 'cold', label: 'Cold Beverages' },
  { id: 'creams', label: 'Creams & Desserts' },
]

/**
 * PRICES — TODO: replace `null` with the verified price in rupees, e.g. 120.
 * While a price is `null` the site shows "₹ —" and "Price on request".
 */
export const PRICES: Record<string, number | null> = {
  watermelon: null,
  'cold-coco': null,
  'coconut-rajwadi': null,
  'fruit-shakes': null,
  'fresh-juices': null,
  creams: null,
}

export interface Product {
  id: string
  name: string
  category: CategoryId
  blurb: string
  /** path under /images, or null → illustrated placeholder until a photo is added */
  image: string | null
  accent: string
  featured: boolean
}

export const PRODUCTS: Product[] = [
  {
    id: 'watermelon',
    name: 'Watermelon',
    category: 'juices',
    blurb: 'A watermelon showpiece served in a carved watermelon bowl, finished with a drizzle of cream.',
    image: 'watermelon.webp',
    accent: '#FF3D5A',
    featured: true,
  },
  {
    id: 'cold-coco',
    name: 'Cold Coco',
    category: 'cold',
    blurb: 'Our chilled Cold Coco, poured cold and served with a straw — a popular order at the counter.',
    image: 'cold-coco.webp',
    accent: '#B5651D',
    featured: true,
  },
  {
    id: 'coconut-rajwadi',
    name: 'Coconut Rajwadi with Dry Fruits',
    category: 'special',
    blurb: 'Served in a whole coconut and topped with dry fruits — the one people take photos of.',
    image: 'coconut-rajwadi.webp',
    accent: '#9BDB3A',
    featured: true,
  },
  {
    id: 'fruit-shakes',
    name: 'Fresh Fruit Shakes',
    category: 'shakes',
    blurb: 'Tall, colourful fruit shakes served in a glass mug. Ask at the counter for today’s flavours.',
    image: 'fruit-shake.webp',
    accent: '#FF7A1A',
    featured: true,
  },
  {
    id: 'fresh-juices',
    name: 'Fresh Fruit Juices',
    category: 'juices',
    blurb: 'Fresh fruit juices made to order. Ask at the counter for the fruits available today.',
    image: null,
    accent: '#FFC83D',
    featured: false,
  },
  {
    id: 'creams',
    name: 'Creams & Other Beverages',
    category: 'creams',
    blurb: 'Scoops of cream topped with pomegranate pearls, plus other cool treats from the counter.',
    image: 'cream-dessert.webp',
    accent: '#FF3D5A',
    featured: false,
  },
]

export const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`

export const SERVICES = [
  { id: 'dine', title: 'Dine-in', text: 'Sit down and enjoy your drink at the shop in Vesu.' },
  { id: 'take', title: 'Takeaway', text: 'Grab your favourite and go — call ahead to save time.' },
  { id: 'deliver', title: 'Home Delivery', text: 'Home delivery is available. Call or WhatsApp us to order.' },
] as const

/** TODO: replace with the real timings. Leave `open`/`close` empty until confirmed. */
export const HOURS: { day: string; open: string; close: string }[] = [
  { day: 'Monday', open: '', close: '' },
  { day: 'Tuesday', open: '', close: '' },
  { day: 'Wednesday', open: '', close: '' },
  { day: 'Thursday', open: '', close: '' },
  { day: 'Friday', open: '', close: '' },
  { day: 'Saturday', open: '', close: '' },
  { day: 'Sunday', open: '', close: '' },
]

export interface GalleryItem {
  id: string
  file: string
  title: string
  tag: string
  alt: string
  /** layout hint for the masonry: tall / wide / normal */
  ratio: string
}

export const GALLERY: GalleryItem[] = [
  { id: 'g1', file: 'watermelon.webp', title: 'Watermelon', tag: 'Watermelon', alt: 'Watermelon dessert served in a carved watermelon bowl with a carved yellow fruit flower', ratio: '3/4' },
  { id: 'g4', file: 'fruit-shake.webp', title: 'Fresh Fruit Shake', tag: 'Shakes', alt: 'Tall layered fruit shake in a glass mug topped with fruit slices', ratio: '4/5' },
  { id: 'g2', file: 'cold-coco.webp', title: 'Cold Coco', tag: 'Cold Coco', alt: 'A cup of chilled Cold Coco with a black straw', ratio: '1/1' },
  { id: 'g3', file: 'coconut-rajwadi.webp', title: 'Coconut Rajwadi', tag: 'Coconut', alt: 'Coconut Rajwadi with dry fruits served in a whole coconut', ratio: '3/4' },
  { id: 'g5', file: 'cream-dessert.webp', title: 'Creams & Desserts', tag: 'Creams', alt: 'Scoops of cream topped with pomegranate seeds', ratio: '4/5' },
  { id: 'g6', file: 'fruit-bowl.webp', title: 'Fresh Fruit Bowl', tag: 'Fruit', alt: 'Boat-shaped bowl of fresh cut fruit with grapes and watermelon', ratio: '3/4' },
  { id: 'g7', file: 'pink-fruit-shake.webp', title: 'Pink Fruit Shake', tag: 'Shakes', alt: 'Hand holding a pink fruit shake with a pineapple slice garnish in front of a fruit counter', ratio: '4/5' },
  { id: 'g8', file: 'pineapple-special.webp', title: 'Pineapple Special', tag: 'Specials', alt: 'Pineapple served as a bowl topped with dry fruits', ratio: '3/4' },
  { id: 'g9', file: 'chocolate-shake.webp', title: 'Chocolate Shake', tag: 'Shakes', alt: 'Chocolate shake topped with cookie crumble in a glass mug', ratio: '3/4' },
  { id: 'g10', file: 'cream-glass.webp', title: 'Cream Dessert', tag: 'Creams', alt: 'Glass of cream dessert topped with pomegranate on a wooden board', ratio: '1/1' },
  { id: 'g11', file: 'coconut-special.webp', title: 'Coconut Special', tag: 'Coconut', alt: 'Coconut with dry fruits surrounded by decorative sticks', ratio: '3/4' },
  { id: 'g12', file: 'drinks-trio.webp', title: 'Fresh Drinks', tag: 'Specials', alt: 'Three tall fresh drinks on the counter with straws', ratio: '4/5' },
  { id: 'g13', file: 'choco-drizzle-shake.webp', title: 'Chocolate Drizzle Shake', tag: 'Shakes', alt: 'Tall shake with chocolate drizzle and nuts on top', ratio: '3/4' },
  { id: 'g14', file: 'dry-fruit-shake.webp', title: 'Dry Fruit Shake', tag: 'Shakes', alt: 'Yellow shake in a glass mug topped with dry fruits', ratio: '3/4' },
  { id: 'g15', file: 'thick-shake.webp', title: 'Thick Shake', tag: 'Shakes', alt: 'Thick shake in a tall glass mug with a nutty topping', ratio: '4/5' },
  { id: 'g16', file: 'shake-pair.webp', title: 'Chocolate Shakes', tag: 'Shakes', alt: 'Two chocolate shakes with cookie and cream toppings on a table', ratio: '4/3' },
  { id: 'g17', file: 'dessert-tray.webp', title: 'Dessert Tray', tag: 'Creams', alt: 'Hand holding a tray of dessert pieces topped with cream', ratio: '3/4' },
  { id: 'g18', file: 'garnished-bowl.webp', title: 'Garnished Bowl', tag: 'Specials', alt: 'Hand holding a bowl topped with grated coconut and carrot flowers', ratio: '3/4' },
]

export const MARQUEE = ['Fresh Juices', 'Fruit Shakes', 'Cold Coco', 'Watermelon', 'Coconut Rajwadi', 'Creams', 'Dine-in', 'Takeaway', 'Home Delivery']
