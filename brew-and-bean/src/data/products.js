const u = (id, w = 800) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`

export const categories = [
  { id: 'all', label: 'All' },
  { id: 'hot', label: 'Hot' },
  { id: 'iced', label: 'Iced' },
  { id: 'signature', label: 'Signature' },
]

/**
 * art      → illustration variant used behind/instead of the photo
 * tex      → crema pattern drawn on the 3D cup (see scene/textures.js)
 * liquid   → colours used by the 3D showcase
 * notes    → 0–5 scores for the product detail view
 */
export const products = [
  { id: 'espresso', name: 'Espresso', price: 149, category: 'hot', tag: 'Bold · Chocolatey', art: 'espresso', tex: 'espresso',
    img: u('photo-1510707577719-ae7c14805e3a'), roast: 'Dark', size: '60 ml',
    description: 'A velvety double shot with dark cocoa, toasted hazelnut and a lingering caramel finish.',
    taste: ['Dark cocoa', 'Hazelnut', 'Caramel'], notes: { Intensity: 5, Sweetness: 1, Body: 4 } },
  { id: 'cappuccino', name: 'Cappuccino', price: 179, category: 'hot', tag: 'Silky · Balanced', art: 'cappuccino', tex: 'cappuccino',
    img: u('photo-1572442388796-11668a67e53d'), roast: 'Medium-dark', size: '180 ml',
    description: 'Equal parts espresso, steamed milk and cloud-like microfoam, dusted with Madagascan cocoa.',
    taste: ['Cocoa', 'Toasted milk', 'Brown sugar'], notes: { Intensity: 3, Sweetness: 2, Body: 4 } },
  { id: 'classic-latte', name: 'Classic Latte', price: 199, category: 'hot', tag: 'Smooth · Mellow', art: 'latte', tex: 'latte',
    img: u('photo-1461023058943-07fcbe16d735'), roast: 'Medium', size: '240 ml',
    description: 'Double espresso under a generous pour of silky steamed milk, finished with delicate latte art.',
    taste: ['Warm milk', 'Almond', 'Honey'], notes: { Intensity: 2, Sweetness: 3, Body: 3 } },
  { id: 'caramel-latte', name: 'Caramel Latte', price: 229, category: 'hot', tag: 'Sweet · Creamy', art: 'latte', tex: 'caramel',
    img: u('photo-1485808191679-5f86510681a2'), roast: 'Medium', size: '240 ml',
    description: 'House-made salted caramel folded into smooth espresso and silky steamed milk.',
    taste: ['Salted caramel', 'Vanilla', 'Cream'], notes: { Intensity: 2, Sweetness: 5, Body: 4 } },
  { id: 'mocha', name: 'Mocha', price: 249, category: 'hot', tag: 'Rich · Indulgent', art: 'mocha', tex: 'mocha',
    img: u('photo-1578314675249-a6910f80cc4e'), roast: 'Medium-dark', size: '240 ml',
    description: 'Single-origin espresso meets dark Belgian chocolate and steamed milk, topped with a cocoa swirl.',
    taste: ['Dark chocolate', 'Roasted nuts', 'Cream'], notes: { Intensity: 3, Sweetness: 4, Body: 5 } },
  { id: 'cold-brew', name: 'Cold Brew', price: 219, category: 'iced', tag: 'Smooth · Refreshing', art: 'cold', tex: 'espresso',
    img: u('photo-1517701604599-bb29b565090c'), roast: 'Medium', size: '300 ml',
    description: 'Steeped for 18 hours and served over crystal ice — low acidity, naturally sweet.',
    taste: ['Molasses', 'Cacao nib', 'Orange peel'], notes: { Intensity: 4, Sweetness: 2, Body: 3 } },
  { id: 'vanilla-iced', name: 'Vanilla Iced Coffee', price: 239, category: 'iced', tag: 'Sweet · Cooling', art: 'cold', tex: 'latte',
    img: u('photo-1461023058943-07fcbe16d735'), roast: 'Medium', size: '350 ml',
    description: 'Chilled espresso shaken with Madagascan vanilla and cold milk over hand-cut ice.',
    taste: ['Vanilla bean', 'Milk chocolate', 'Cream'], notes: { Intensity: 3, Sweetness: 4, Body: 3 } },
  { id: 'signature', name: 'Premium Signature Coffee', price: 299, category: 'signature', tag: 'Rare · Limited', art: 'signature', tex: 'signature',
    img: u('photo-1495474472287-4d71bcdd2085'), roast: 'Light-medium', size: '200 ml',
    description: 'Our reserve micro-lot, hand-poured with honey, orange zest and a whisper of cardamom.',
    taste: ['Honey', 'Orange zest', 'Cardamom'], notes: { Intensity: 4, Sweetness: 3, Body: 4 } },
]

// Drinks highlighted in the interactive 3D showcase.
export const showcaseIds = ['signature', 'mocha', 'caramel-latte', 'cappuccino']
