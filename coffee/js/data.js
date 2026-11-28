/* KAFFA — product catalogue & shared art generators */
window.CURRENCY = '$';
window.FREE_SHIP = 60;
window.SIZES = {
  '250g': { label: '250g', mult: 1 },
  '500g': { label: '500g', mult: 1.9 },
  '1kg':  { label: '1kg',  mult: 3.4 }
};
window.IMG = {
  hero:  'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=2000&q=70',
  about: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=70',
  beans: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=1400&q=70',
  pour:  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=70',
  roast: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1200&q=70'
};
window.PRODUCTS = [
  { id:'ethiopia-yirgacheffe', name:'Ethiopia Yirgacheffe', cat:'Single Origin', origin:'Yirgacheffe, Ethiopia', roast:1, price:24, rating:4.9, reviews:312, best:true, badge:'Best Seller', color:'#c98b4b', notes:['Jasmine','Bergamot','Peach'],
    desc:'A floral, tea-like cup from high-altitude washed lots. Bright, delicate and endlessly aromatic — our most celebrated coffee.', altitude:'1,900–2,200 m', process:'Washed' },
  { id:'colombia-huila', name:'Colombia Huila', cat:'Single Origin', origin:'Huila, Colombia', roast:2, price:22, rating:4.8, reviews:184, badge:'', color:'#a4623a', notes:['Red apple','Caramel','Cocoa'],
    desc:'Sweet, balanced and instantly comforting. Grown on volcanic soil and honey-processed for a rounded, syrupy body.', altitude:'1,600–1,900 m', process:'Honey' },
  { id:'kenya-aa-nyeri', name:'Kenya AA Nyeri', cat:'Single Origin', origin:'Nyeri, Kenya', roast:2, price:26, rating:4.9, reviews:141, badge:'Limited', color:'#8f3f33', notes:['Blackcurrant','Grapefruit','Brown sugar'],
    desc:'Vivid, juicy and complex. Classic Kenyan acidity with a lingering blackcurrant sweetness.', altitude:'1,700–1,950 m', process:'Washed' },
  { id:'sumatra-mandheling', name:'Sumatra Mandheling', cat:'Single Origin', origin:'Lintong, Indonesia', roast:4, price:23, rating:4.7, reviews:97, badge:'', color:'#4a2c1c', notes:['Dark chocolate','Cedar','Spice'],
    desc:'Earthy, heavy-bodied and wonderfully smooth. Wet-hulled in the traditional Giling Basah style.', altitude:'1,200–1,500 m', process:'Wet-hulled' },
  { id:'guatemala-antigua', name:'Guatemala Antigua', cat:'Single Origin', origin:'Antigua, Guatemala', roast:3, price:23, rating:4.8, reviews:120, badge:'', color:'#7a4a2b', notes:['Toffee','Orange zest','Almond'],
    desc:'Grown in the shadow of three volcanoes. Velvety, chocolatey and gently citrusy.', altitude:'1,500–1,700 m', process:'Washed' },
  { id:'signature-house-blend', name:'Signature House Blend', cat:'Blends', origin:'Brazil · Colombia · Ethiopia', roast:3, price:20, rating:4.9, reviews:486, best:true, badge:'Best Seller', color:'#6b3e26', notes:['Milk chocolate','Hazelnut','Honey'],
    desc:'The coffee that started it all. A harmonious daily blend that shines black, with milk, or as espresso.', altitude:'Blend', process:'Mixed' },
  { id:'midnight-espresso', name:'Midnight Espresso Blend', cat:'Blends', origin:'Brazil · Sumatra · India', roast:4, price:21, rating:4.9, reviews:402, best:true, badge:'Bold', color:'#2b1810', notes:['Dark cacao','Molasses','Toasted oak'],
    desc:'Deep, syrupy and built for espresso. Thick crema, a chocolate finish and enough backbone to cut through milk.', altitude:'Blend', process:'Mixed' },
  { id:'golden-hour', name:'Golden Hour Blend', cat:'Blends', origin:'Kenya · Costa Rica', roast:2, price:21, rating:4.7, reviews:88, badge:'New', color:'#d1a15a', notes:['Apricot','Vanilla','Lemon tea'],
    desc:'A bright, sunny blend crafted for filter and pour-over. Sparkling and sweet from first sip to last.', altitude:'Blend', process:'Washed' },
  { id:'velvet-decaf', name:'Velvet Decaf', cat:'Decaf', origin:'Colombia', roast:3, price:22, rating:4.6, reviews:73, badge:'', color:'#8a6d57', notes:['Caramel','Walnut','Cocoa'],
    desc:'Swiss Water® decaffeinated — 99.9% caffeine-free with every ounce of flavour left in the cup.', altitude:'1,700 m', process:'Swiss Water' },
  { id:'cold-brew-reserve', name:'Cold Brew Reserve', cat:'Cold Brew', origin:'Brazil · Ethiopia', roast:3, price:25, rating:4.8, reviews:265, best:true, badge:'Best Seller', color:'#3c5a56', notes:['Dark cherry','Cocoa nib','Smooth'],
    desc:'A coarse-ground blend roasted for 18-hour steeping. Ultra-smooth, low acid and naturally sweet.', altitude:'Blend', process:'Natural' },
  { id:'cold-brew-bottles', name:'Cold Brew · 6 Bottles', cat:'Cold Brew', origin:'Brazil · Ethiopia', roast:3, price:28, rating:4.7, reviews:59, badge:'Ready to drink', color:'#46605c', notes:['Chocolate','Caramel','Silky'],
    desc:'Our reserve cold brew, steeped slowly and bottled fresh. Six 330ml glass bottles, ready to pour over ice.', altitude:'Blend', process:'Cold steeped' },
  { id:'discovery-gift-box', name:'Discovery Gift Box', cat:'Gifts', origin:'Four origins', roast:2, price:48, rating:5.0, reviews:176, best:false, badge:'Gift', color:'#b8935e', notes:['Curated','4 × 100g','Tasting card'],
    desc:'Four of our finest single origins in a hand-finished keepsake box, with brewing guide and tasting notes card.', altitude:'Assorted', process:'Assorted' }
];
window.REVIEWS = [
  { name:'Priya Sharma', role:'Home barista', stars:5, text:'The Yirgacheffe is the best coffee I have ever brewed at home. Floral, sweet, and it arrived days after roasting. I\'m completely hooked.' },
  { name:'Daniel Moreau', role:'Café owner, Lyon', stars:5, text:'We switched our espresso to the Midnight Blend and customers noticed within a week. Consistent, rich, beautiful crema.' },
  { name:'Aisha Khan', role:'Coffee lover', stars:5, text:'The packaging, the aroma when you open the bag, the taste — everything feels luxurious. The gift box was a huge hit.' },
  { name:'Marcus Lee', role:'Product designer', stars:4, text:'Cold Brew Reserve is dangerously smooth. I now keep a pitcher in the fridge all summer. Delivery was fast and the bag is gorgeous.' },
  { name:'Sofia Rossi', role:'Pour-over fan', stars:5, text:'Golden Hour tastes like apricot tea. Their brew guides are so helpful — my filter coffee finally tastes like a café\'s.' },
  { name:'Rohan Mehta', role:'Espresso nerd', stars:5, text:'Transparent sourcing, roast dates on every bag, and real flavour notes that actually match. Rare to find this quality.' }
];
window.DRINKS = [
  { id:'espresso',   name:'Espresso',   price:3.5, size:'30 ml',  desc:'A concentrated shot pulled from our Midnight blend — thick golden crema, dark cacao and a clean, lingering finish.', ing:['Double shot','Crema','No milk'], layers:[['#3a1f10',55],['#c68a4e',12]] },
  { id:'cappuccino', name:'Cappuccino', price:4.8, size:'180 ml', desc:'Equal parts espresso, steamed milk and silky microfoam. Classic, balanced, dusted with Madagascan cocoa.', ing:['Double shot','Steamed milk','Microfoam'], layers:[['#3a1f10',22],['#e6d3b5',36],['#faf3e8',32]] },
  { id:'latte',      name:'Latte',      price:5.2, size:'300 ml', desc:'Smooth and creamy — a gentle shot of espresso lifted by velvety milk and finished with a swirl of latte art.', ing:['Single shot','Steamed milk','Latte art'], layers:[['#3a1f10',14],['#d9bf9b',56],['#faf3e8',18]] },
  { id:'americano',  name:'Americano',  price:4.0, size:'240 ml', desc:'Two shots of espresso opened up with hot water for a long, clean cup that lets the origin speak.', ing:['Double shot','Hot water','Black'], layers:[['#2d170c',22],['#5d3a22',64],['#a56d3f',8]] },
  { id:'mocha',      name:'Mocha',      price:5.6, size:'300 ml', desc:'Espresso meets Belgian dark chocolate and steamed milk, crowned with whipped cream and cocoa shavings.', ing:['Double shot','Dark chocolate','Whipped cream'], layers:[['#2b160c',20],['#6b4029',34],['#d9bf9b',24],['#fbf6ee',18]] }
];

/* ---------- Art generators (inline SVG, always crisp, no network) ---------- */
window.bagSVG = function (color, name, size) {
  const short = (name || '').toUpperCase();
  const label = short.length > 24 ? short.slice(0, 23) + '…' : short;
  return `<svg class="bag" viewBox="0 0 300 380" role="img" aria-label="${name} coffee bag" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g${size||''}${color.slice(1)}" x1="0" x2="1"><stop offset="0" stop-color="${color}"/><stop offset=".5" stop-color="${color}" stop-opacity=".92"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <linearGradient id="sh${color.slice(1)}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
  </defs>
  <ellipse cx="150" cy="362" rx="100" ry="10" fill="#000" opacity=".18"/>
  <path d="M60 70 Q150 50 240 70 L252 340 Q150 362 48 340 Z" fill="${color}"/>
  <path d="M60 70 Q150 50 240 70 L252 340 Q150 362 48 340 Z" fill="url(#g${size||''}${color.slice(1)})" opacity=".55"/>
  <path d="M60 70 Q150 50 240 70 L252 340 Q150 362 48 340 Z" fill="url(#sh${color.slice(1)})"/>
  <path d="M60 70 Q150 90 240 70 L240 52 Q150 72 60 52 Z" fill="#000" opacity=".22"/>
  <path d="M60 52 Q150 72 240 52" stroke="#fff" stroke-opacity=".25" fill="none"/>
  <rect x="104" y="30" width="92" height="18" rx="3" fill="#000" opacity=".25"/>
  <rect x="78" y="128" width="144" height="168" rx="6" fill="#f6ecdc"/>
  <rect x="85" y="135" width="130" height="154" rx="3" fill="none" stroke="#6b4a2f" stroke-width=".8" opacity=".6"/>
  <g transform="translate(150 168)"><ellipse rx="13" ry="18" fill="#3b2416"/><path d="M0 -17 C -6 -6 6 6 0 17" stroke="#f6ecdc" stroke-width="2.2" fill="none"/></g>
  <text x="150" y="212" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-size="24" letter-spacing="7" fill="#2b1810">KAFFA</text>
  <line x1="120" y1="222" x2="180" y2="222" stroke="#b07a45"/>
  <text x="150" y="246" text-anchor="middle" font-family="Inter, sans-serif" font-size="7.6" letter-spacing="1" fill="#4a2c1c" font-weight="600">${label}</text>
  <text x="150" y="268" text-anchor="middle" font-family="Inter, sans-serif" font-size="7.5" letter-spacing="2" fill="#8a6a4a">SPECIALTY · ${size || '250G'}</text>
</svg>`;
};
window.cupSVG = function (layers) {
  const top = 56, bottom = 168, h = bottom - top;
  let y = bottom, rects = '';
  layers.slice().forEach(([c, p]) => { const hh = h * p / 100; y -= hh; rects += `<rect x="30" y="${y.toFixed(1)}" width="150" height="${hh.toFixed(1)}" fill="${c}"/>`; });
  return `<svg class="cup" viewBox="0 0 210 210" role="img" aria-label="Coffee cup" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="cupclip"><path d="M52 56 H158 L148 168 Q147 178 137 178 H73 Q63 178 62 168 Z"/></clipPath></defs>
  <g class="steam" stroke="#e6d5bd" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"><path d="M85 40 q-8 -10 0 -20 t0 -16"/><path d="M105 40 q-8 -10 0 -20 t0 -16"/><path d="M125 40 q-8 -10 0 -20 t0 -16"/></g>
  <ellipse cx="105" cy="190" rx="86" ry="12" fill="#000" opacity=".25"/>
  <ellipse cx="105" cy="184" rx="80" ry="10" fill="#f1e6d3"/>
  <ellipse cx="105" cy="182" rx="62" ry="6" fill="#e3d3ba"/>
  <path d="M154 78 q36 0 34 28 q-2 26 -34 26" stroke="#f1e6d3" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M52 56 H158 L148 168 Q147 178 137 178 H73 Q63 178 62 168 Z" fill="#f6ecdc"/>
  <g clip-path="url(#cupclip)">${rects}</g>
  <path d="M60 60 L68 164" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="105" cy="56" rx="53" ry="6" fill="none" stroke="#e3d3ba" stroke-width="2"/>
</svg>`;
};
