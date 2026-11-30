const PHOTO = `${import.meta.env.BASE_URL}images/floating-beans.webp`

export const categories = [
  { id: 'all', label: 'All' },
  { id: 'hot', label: 'Hot' },
  { id: 'iced', label: 'Iced' },
  { id: 'signature', pos: '92% 50%', veg: true, label: 'Signature' },
]

/**
 * art   → illustration variant, only shown if the photo fails to load
 * tex   → crema pattern drawn on the 3D cup (see three/textures.js)
 * notes → 0–5 scores for the product detail view
 */
export const products = [
  { id: 'espresso', pos: '12% 30%', veg: true, name: 'Espresso', price: 149, category: 'hot', tag: 'Strong', art: 'espresso', tex: 'espresso',
    img: PHOTO, roast: 'Dark', size: '60 ml',
    description: 'A double shot from our house blend. Dark cocoa up front, a little hazelnut, and a sweet finish.',
    taste: ['Dark cocoa', 'Hazelnut', 'Caramel'], notes: { Intensity: 5, Sweetness: 1, Body: 4 } },
  { id: 'cappuccino', pos: '88% 18%', veg: true, name: 'Cappuccino', price: 179, category: 'hot', tag: 'Milky', art: 'cappuccino', tex: 'cappuccino',
    img: PHOTO, roast: 'Medium-dark', size: '180 ml',
    description: 'Espresso, steamed milk and a thick layer of foam, with cocoa on top. The one most people start with.',
    taste: ['Cocoa', 'Toasted milk', 'Brown sugar'], notes: { Intensity: 3, Sweetness: 2, Body: 4 } },
  { id: 'classic-latte', pos: '50% 62%', veg: true, name: 'Classic Latte', price: 199, category: 'hot', tag: 'Mild', art: 'latte', tex: 'latte',
    img: PHOTO, roast: 'Medium', size: '240 ml',
    description: 'A double shot with plenty of steamed milk. Mellow, milky and easy to finish.',
    taste: ['Warm milk', 'Almond', 'Honey'], notes: { Intensity: 2, Sweetness: 3, Body: 3 } },
  { id: 'caramel-latte', pos: '20% 85%', veg: true, name: 'Caramel Latte', price: 229, category: 'hot', tag: 'Sweet', art: 'latte', tex: 'caramel',
    img: PHOTO, roast: 'Medium', size: '240 ml',
    description: 'Espresso and steamed milk with caramel we cook in-house, with a pinch of salt.',
    taste: ['Salted caramel', 'Vanilla', 'Cream'], notes: { Intensity: 2, Sweetness: 5, Body: 4 } },
  { id: 'mocha', pos: '82% 78%', veg: true, name: 'Mocha', price: 249, category: 'hot', tag: 'Chocolate', art: 'mocha', tex: 'mocha',
    img: PHOTO, roast: 'Medium-dark', size: '240 ml',
    description: 'Espresso and steamed milk with melted dark chocolate. Rich, but not too sweet.',
    taste: ['Dark chocolate', 'Roasted nuts', 'Cream'], notes: { Intensity: 3, Sweetness: 4, Body: 5 } },
  { id: 'cold-brew', pos: '50% 12%', veg: true, name: 'Cold Brew', price: 219, category: 'iced', tag: 'Cold', art: 'cold', tex: 'espresso',
    img: PHOTO, roast: 'Medium', size: '300 ml',
    description: 'Steeped for 18 hours, then served over ice. Smooth, low in acidity and naturally sweet.',
    taste: ['Molasses', 'Cacao nib', 'Orange peel'], notes: { Intensity: 4, Sweetness: 2, Body: 3 } },
  { id: 'vanilla-iced', pos: '8% 55%', veg: true, name: 'Vanilla Iced Coffee', price: 239, category: 'iced', tag: 'Cold and sweet', art: 'cold', tex: 'latte',
    img: PHOTO, roast: 'Medium', size: '350 ml',
    description: 'Espresso shaken with vanilla and cold milk, poured over ice. Sweet and cooling.',
    taste: ['Vanilla bean', 'Milk chocolate', 'Cream'], notes: { Intensity: 3, Sweetness: 4, Body: 3 } },
  { id: 'signature', pos: '92% 50%', veg: true, name: 'Premium Signature Coffee', price: 299, category: 'signature', tag: 'Small lot', art: 'signature', tex: 'signature',
    img: PHOTO, roast: 'Light-medium', size: '200 ml',
    description: 'Our best small-lot coffee, poured by hand with honey, orange zest and a little cardamom.',
    taste: ['Honey', 'Orange zest', 'Cardamom'], notes: { Intensity: 4, Sweetness: 3, Body: 4 } },
]

// Drinks highlighted in the interactive 3D showcase.
export const showcaseIds = ['signature', 'mocha', 'caramel-latte', 'cappuccino']
