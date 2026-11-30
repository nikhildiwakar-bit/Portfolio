/**
 * ALL EDITABLE CONTENT LIVES HERE.
 * Anything marked TODO is not yet verified — fill it in when you have the real value.
 */
import photoSizes from './photos.json'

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
  /** TODO: paste the shop's exact Google "reviews" link here when you have it. Until then we link to the Google Maps listing. */
  googleReviewsUrl: '',
  zomatoUrl: 'https://www.zomato.com/surat/shakers-n-juicers-vesu',
  instagramHandle: 'shakers_n_juicers',
  instagramUrl: 'https://www.instagram.com/shakers_n_juicers/',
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

/* ---------- photos (shown at their natural aspect ratio — never cropped) ---------- */
export type PhotoName = keyof typeof photoSizes
export interface Photo { src: string; w: number; h: number }
export function photo(name: string): Photo {
  const [w, h] = (photoSizes as Record<string, number[]>)[name] ?? [4, 5]
  return { src: `${import.meta.env.BASE_URL}images/${name}.webp`, w, h }
}

/* ---------- menu ---------- */
export type CategoryId = 'juices' | 'shakes' | 'special' | 'cold' | 'bowls' | 'creams'

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'juices', label: 'Fresh Juices' },
  { id: 'shakes', label: 'Fruit Shakes' },
  { id: 'special', label: 'Special Shakes' },
  { id: 'cold', label: 'Cold Beverages' },
  { id: 'bowls', label: 'Fruit Bowls' },
  { id: 'creams', label: 'Creams & Desserts' },
]

/**
 * PRICES — TODO: replace `null` with the verified price in rupees, e.g. 120.
 * While a price is `null` the site shows "Price on request". No prices were invented.
 */
export const PRICES: Record<string, number | null> = {
  watermelon: null, 'watermelon-juice': null, 'fresh-juices': null,
  'fruit-shakes': null, 'purple-shake': null, 'pineapple-shake': null,
  'oreo-shake': null, bahubali: null, 'coconut-rajwadi': null,
  'cold-coco': null,
  'fruit-salad': null, 'mix-fruit-cream': null, 'pineapple-dryfruit': null,
  'ice-cream': null, creams: null, 'smoking-dessert': null,
}

export interface Product {
  id: string
  name: string
  category: CategoryId
  blurb: string
  photo: string
  featured: boolean
}

export const PRODUCTS: Product[] = [
  { id: 'watermelon', name: 'Watermelon', category: 'juices', photo: 'watermelon-bowl', featured: true, blurb: 'A showpiece served in a carved watermelon bowl, finished with cream and a carved flower.' },
  { id: 'cold-coco', name: 'Cold Coco', category: 'cold', photo: 'cold-coco', featured: true, blurb: 'Our chilled Cold Coco, served cold with straws — a regular favourite at the counter.' },
  { id: 'coconut-rajwadi', name: 'Coconut Rajwadi with Dry Fruits', category: 'special', photo: 'coconut-rajwadi', featured: true, blurb: 'Served in a whole coconut and topped with dry fruits.' },
  { id: 'fruit-shakes', name: 'Fresh Fruit Shakes', category: 'shakes', photo: 'fruit-shake', featured: true, blurb: 'Tall, colourful fruit shakes in a glass mug. Ask at the counter for today’s flavours.' },
  { id: 'watermelon-juice', name: 'Watermelon Juice', category: 'juices', photo: 'watermelon-juice', featured: false, blurb: 'Chilled watermelon juice in a big glass mug.' },
  { id: 'fresh-juices', name: 'Fresh Fruit Juices', category: 'juices', photo: 'fresh-juice-mugs', featured: false, blurb: 'Fresh fruit juices served in glass mugs. Ask which fruits are available today.' },
  { id: 'purple-shake', name: 'Purple Fruit Shake', category: 'shakes', photo: 'purple-fruit-shake', featured: false, blurb: 'A tall, thick purple fruit shake.' },
  { id: 'pineapple-shake', name: 'Pineapple Shake', category: 'shakes', photo: 'pineapple-shake', featured: false, blurb: 'A bright yellow shake, served in a glass mug.' },
  { id: 'oreo-shake', name: 'Oreo Shake', category: 'special', photo: 'oreo-shake', featured: false, blurb: 'A chocolate-swirled shake topped with cookie crumble.' },
  { id: 'bahubali', name: 'Bahubali Shake', category: 'special', photo: 'bahubali-shake', featured: false, blurb: 'A layered shake topped with dry fruits.' },
  { id: 'fruit-salad', name: 'Fruit Salad', category: 'bowls', photo: 'fruit-salad', featured: false, blurb: 'Fresh cut fruit served in a boat-shaped bowl.' },
  { id: 'mix-fruit-cream', name: 'Mix Fruit with Cream & Ice-Cream', category: 'bowls', photo: 'mix-fruit-cream', featured: false, blurb: 'Mixed fruit served with cream and ice-cream.' },
  { id: 'pineapple-dryfruit', name: 'Pineapple Dry Fruit', category: 'bowls', photo: 'pineapple-dryfruit', featured: false, blurb: 'A whole pineapple served as a bowl, topped with dry fruits.' },
  { id: 'ice-cream', name: 'Ice Cream', category: 'creams', photo: 'ice-cream-pomegranate', featured: false, blurb: 'A scoop of ice cream with cream and pomegranate pearls.' },
  { id: 'creams', name: 'Creams & Other Beverages', category: 'creams', photo: 'cream-dessert', featured: false, blurb: 'Scoops of cream with pomegranate, plus other cool treats from the counter.' },
  { id: 'smoking-dessert', name: 'Smoking Dessert', category: 'creams', photo: 'smoking-dessert', featured: false, blurb: 'A chocolate dessert served on a smoking plate.' },
]

export const SERVICES = [
  { id: 'dine', title: 'Dine-in', text: 'Sit down and enjoy your drink at the shop in Vesu.' },
  { id: 'take', title: 'Takeaway', text: 'Grab your favourite and go — call ahead to save time.' },
  { id: 'deliver', title: 'Home Delivery', text: 'Home delivery is available. Call or WhatsApp us to order.' },
] as const

/** TODO: replace with exact timings. Leave `open`/`close` empty until confirmed. */
export const HOURS: { day: string; open: string; close: string }[] = [
  { day: 'Monday', open: '', close: '' },
  { day: 'Tuesday', open: '', close: '' },
  { day: 'Wednesday', open: '', close: '' },
  { day: 'Thursday', open: '', close: '' },
  { day: 'Friday', open: '', close: '' },
  { day: 'Saturday', open: '', close: '' },
  { day: 'Sunday', open: '', close: '' },
]
export const HOURS_NOTE = 'Listed as open daily until 11:45 PM. Timings may change on festivals — please call to confirm.'

/* ---------- gallery ---------- */
export type GalleryTag = 'Store' | 'Juices' | 'Shakes' | 'Coconut' | 'Bowls' | 'Desserts'
export interface GalleryItem { id: string; photo: string; title: string; tag: GalleryTag; alt: string }

const g = (photo: string, title: string, tag: GalleryTag, alt: string): GalleryItem => ({ id: photo, photo, title, tag, alt })
export const GALLERY: GalleryItem[] = [
  g('storefront', 'Our Storefront', 'Store', "Shakers 'n' Juicers shop front at Times Corner, Vesu"),
  g('watermelon-bowl', 'Watermelon', 'Bowls', 'Watermelon served in a carved watermelon bowl with a carved yellow flower'),
  g('shake-trio', 'Fresh Drinks', 'Juices', 'Three tall fresh drinks on the counter with straws'),
  g('coconut-rajwadi', 'Coconut Rajwadi', 'Coconut', 'Coconut Rajwadi with dry fruits served in a whole coconut'),
  g('fruit-shake', 'Fresh Fruit Shake', 'Shakes', 'Tall layered fruit shake in a glass mug topped with fruit slices'),
  g('fruit-salad', 'Fruit Salad', 'Bowls', 'Fresh fruit salad served in a boat-shaped bowl'),
  g('oreo-shake', 'Oreo Shake', 'Shakes', 'Chocolate-swirled shake topped with cookie crumble'),
  g('pineapple-dryfruit', 'Pineapple Dry Fruit', 'Bowls', 'Pineapple served as a bowl topped with dry fruits'),
  g('ice-cream-pomegranate', 'Ice Cream', 'Desserts', 'Ice cream topped with pomegranate pearls on a wooden board'),
  g('purple-fruit-shake', 'Purple Fruit Shake', 'Shakes', 'Tall purple fruit shake in a glass mug'),
  g('cold-coco', 'Cold Coco', 'Juices', 'A tall glass of chilled Cold Coco with two striped straws'),
  g('mix-fruit-cream', 'Mix Fruit with Cream & Ice-Cream', 'Bowls', 'Mixed fruit with cream and ice-cream in a steel bowl'),
  g('watermelon-juice', 'Watermelon Juice', 'Juices', 'Red watermelon juice in a glass mug'),
  g('smoking-dessert', 'Smoking Dessert', 'Desserts', 'Chocolate dessert served on a smoking plate'),
  g('fresh-juice-mugs', 'Fresh Juice Mugs', 'Juices', 'Three glass mugs of fresh juice'),
  g('garnished-bowl', 'Garnished Dessert Bowl', 'Desserts', 'Hand holding a bowl topped with grated coconut and carrot flowers'),
  g('chocolate-shots', 'Chocolate Shots', 'Shakes', 'Rows of small chocolate-drizzled shake glasses'),
  g('pineapple-shake', 'Pineapple Shake', 'Shakes', 'Two yellow shakes in glass mugs'),
  g('coconut-dryfruit-cream', 'Dry Fruit Cream Special', 'Coconut', 'Coconut topped with whipped cream and dry fruits'),
  g('bahubali-shake', 'Bahubali Shake', 'Shakes', 'Layered shake topped with dry fruits'),
  g('layered-rainbow-shake', 'Rainbow Shake', 'Shakes', 'Layered rainbow shake in a glass mug'),
  g('mango-cream-bowl', 'Cream Bowl', 'Desserts', 'Hand holding a cream bowl in front of the shop'),
  g('fresh-fruit-counter', 'Fresh Fruit Counter', 'Juices', 'Cut watermelon, grapes and other fruit on the counter'),
  g('pink-fruit-shake', 'Pink Fruit Shake', 'Shakes', 'Hand holding a pink fruit shake with a pineapple slice garnish'),
  g('fruit-bowl', 'Fresh Fruit Bowl', 'Bowls', 'Boat-shaped bowl of cut fruit with grapes and watermelon'),
  g('cream-dessert', 'Creams & Desserts', 'Desserts', 'Scoops of cream topped with pomegranate seeds'),
  g('coconut-special', 'Coconut Special', 'Coconut', 'Coconut with dry fruits surrounded by decorative sticks'),
  g('choco-drizzle-shake', 'Chocolate Drizzle Shake', 'Shakes', 'Tall shake with chocolate drizzle and nuts on top'),
  g('dry-fruit-shake', 'Dry Fruit Shake', 'Shakes', 'Yellow shake in a glass mug topped with dry fruits'),
  g('thick-shake', 'Thick Shake', 'Shakes', 'Thick shake in a tall glass mug with a nutty topping'),
  g('shake-pair', 'Chocolate Shakes', 'Shakes', 'Two chocolate shakes with cookie and cream toppings'),
  g('dessert-tray', 'Dessert Tray', 'Desserts', 'Hand holding a tray of dessert pieces topped with cream'),
]
