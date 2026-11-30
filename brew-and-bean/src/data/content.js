const local = (name) => `${import.meta.env.BASE_URL}images/${name}`

// Every image ships with the site, so nothing depends on an outside host.
export const images = {
  interior: local('cafe-interior.webp'),
  beans: local('beans-pile.webp'),
  splash: local('splash.webp'),
  floating: local('floating-beans.webp'),
}

export const cafe = {
  address: ['14, 12th Main Road, Indiranagar', 'Bengaluru, Karnataka 560038'],
  phone: '+91 80 4000 0142',
  phoneHref: 'tel:+918040000142',
  email: 'hello@brewandbean.example',
}

export const navLinks = [
  // Same order as the sections appear on the page, so the active link moves top to bottom.
  { label: 'Home', href: '#home' },
  { label: 'Coffee', href: '#coffee' },
  { label: 'Our Story', href: '#story' },
  { label: 'Menu', href: '#menu' },
  { label: 'Contact', href: '#contact' },
]

export const experience = [
  { icon: 'Flame', title: 'Roasted here', text: 'We roast twice a week in a small drum roaster behind the bar. If you ask nicely, we’ll let you watch.' },
  { icon: 'Coffee', title: 'Made by hand', text: 'No pod machines. Every shot is weighed and timed, and if one tastes off we make it again.' },
  { icon: 'Leaf', title: 'Short ingredient list', text: 'Milk from a local dairy, oat milk if you prefer, and syrups we cook ourselves in the kitchen.' },
  { icon: 'Armchair', title: 'A place to sit', text: 'A long wooden counter, a few window seats and free Wi-Fi. Nobody will hurry you along.' },
]

export const menu = [
  { id: 'espresso', title: 'Espresso', note: 'Our house blend, pulled short',
    items: [
      { name: 'Espresso', desc: 'Single or double shot', price: 149 },
      { name: 'Ristretto', desc: 'Shorter and sweeter', price: 159 },
      { name: 'Macchiato', desc: 'Espresso with a spoon of milk foam', price: 169 },
      { name: 'Cortado', desc: 'Espresso and warm milk, half and half', price: 179 },
    ] },
  { id: 'hot', title: 'Hot Coffee', note: 'Served in ceramic',
    items: [
      { name: 'Cappuccino', desc: 'Espresso, steamed milk, thick foam', price: 179 },
      { name: 'Flat White', desc: 'Double ristretto, thin velvety milk', price: 189 },
      { name: 'Caramel Latte', desc: 'Our salted caramel, espresso, milk', price: 229 },
      { name: 'Pour Over', desc: 'Single origin, brewed to order', price: 259 },
    ] },
  { id: 'iced', title: 'Iced Coffee', note: 'Over big ice cubes',
    items: [
      { name: 'Cold Brew', desc: 'Steeped for 18 hours', price: 219 },
      { name: 'Vanilla Iced Coffee', desc: 'Espresso, vanilla, cold milk', price: 239 },
      { name: 'Espresso Tonic', desc: 'Double shot over tonic and orange peel', price: 249 },
      { name: 'Nitro Cold Brew', desc: 'Poured from the tap, no sugar', price: 269 },
    ] },
  { id: 'specialty', title: 'Specialties', note: 'Changes with the season',
    items: [
      { name: 'Honey Lavender Latte', desc: 'Wildflower honey, dried lavender', price: 269 },
      { name: 'Spanish Latte', desc: 'Condensed milk and double espresso', price: 259 },
      { name: 'Affogato', desc: 'Vanilla gelato, hot espresso poured over', price: 279 },
      { name: 'Maple Cinnamon Oat', desc: 'Oat milk, maple, a little cinnamon', price: 269 },
    ] },
]

export const testimonials = [
  { name: 'Ananya Rao', role: 'Works nearby',
    text: 'I stop in around eight on the way to work. The cortado is exactly the right size, and they never make me feel rushed.' },
  { name: 'Vikram Shetty', role: 'Regular since 2019',
    text: 'I bought a bag of the house blend after trying it at the counter. Three weeks on, it still tastes good, which is rare.' },
  { name: 'Meera Nair', role: 'Weekday afternoons',
    text: 'It’s quiet in the afternoons, so I end up here with my laptop more often than I’d admit. Get the cold brew.' },
]

export const hours = [
  { days: 'Monday to Friday', time: '7:30 AM – 9:30 PM', open: [7.5, 21.5], on: [1, 2, 3, 4, 5] },
  { days: 'Saturday and Sunday', time: '8:00 AM – 10:00 PM', open: [8, 22], on: [0, 6] },
]

export const PROMO = { code: 'BEAN20', percent: 20 }
export const DELIVERY = { freeAbove: 499, fee: 49 }
