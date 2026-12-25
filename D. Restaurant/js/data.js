/* Everything the owner may want to change lives in this file. */
const SITE = {
  name: 'D Restaurant',
  hours: 'Every day, 11 am to 11 pm',
  // Country code + number, digits only. When filled in, a finished order
  // gets a button that opens WhatsApp with the order written out.
  whatsapp: ''
};

// price in rupees, g = weight in grams
const ITEMS = {
  special:  {name:'D Special',       price:249, g:413, text:'Aloo tikki and grilled paneer, mint chutney, cheese, tomato and onion.'},
  single:   {name:'Tikki Classic',   price:149, g:268, text:'One crisp aloo tikki, onion, tomato and mayo.'},
  paneer:   {name:'Paneer Tower',    price:279, g:432, text:'Two paneer slabs, two cheese slices, onion and lettuce.'},
  garden:   {name:'Garden Bun',      price:169, g:246, text:'Double lettuce, tomato, onion, cheese and mint chutney.'},
  fries:    {name:'Masala Fries',    price:119, g:160, text:'Thick cut, tossed in red chilli and chaat masala.'},
  samosa:   {name:'Samosa Pair',     price:69,  g:180, text:'Potato and peas in a flaky shell. Two in a plate.'},
  nuggets:  {name:'Paneer Bucket',   price:229, g:320, text:'Crumbed paneer bites, fried golden. Made to share.'},
  dips:     {name:'Three Dips',      price:59,  g:90,  text:'Mint, tamarind and garlic mayo.'},
  tandoori: {name:'Tandoori Wheel',  price:449, g:760, text:'Charred paneer, red onion and coriander.'},
  corn:     {name:'Corn & Capsicum', price:379, g:720, text:'Sweet corn, green capsicum rings, plenty of mozzarella.'},
  marg:     {name:'Margherita',      price:329, g:680, text:'Tomato, mozzarella and basil. Nothing else needed.'},
  slice:    {name:'One Slice',       price:79,  g:95,  text:'A single tandoori slice for a small hunger.'},
  cola:     {name:'D Cola',          price:60,  g:350, text:'Served cold enough to fog the can.'},
  lime:     {name:'Lime Soda',       price:60,  g:350, text:'Nimbu, soda and a pinch of black salt.'},
  donut:    {name:'Choco Donut',     price:89,  g:85,  text:'Dark chocolate glaze with sprinkles.'},
  kesar:    {name:'Kesar Donut',     price:99,  g:85,  text:'Saffron glaze and chopped pistachio.'}
};

const MENU = [
  {name:'Burgers', wall:'#a9143c', items:['special','paneer','single','garden']},
  {name:'Pizza',   wall:'#0d6547', items:['tandoori','corn','marg','slice']},
  {name:'Sides',   wall:'#d9480f', items:['nuggets','fries','samosa','dips']},
  {name:'Cold & sweet', wall:'#4a1230', items:['donut','cola','lime','kesar']}
];

// at = [x, z, size, turn] for each food on the first screen
const COMBOS = [
  {id:'c-special', word:'SPECIAL', name:'The Special', price:379, wall:'#f5a800', floor:'#e08e00', letter:'#a9143c', ink:'#2b0a1b',
   text:'D Special, masala fries and a cold cola.', items:['special','fries','cola'],
   at:[[-1.1,.2,3.3,.2],[1.7,-.5,2.5,-.25],[3.1,.5,2.1,-.2]]},
  {id:'c-wheel', word:'WHEEL', name:'The Wheel', price:499, wall:'#0d6547', floor:'#084d35', letter:'#f7c948', ink:'#fff3dc',
   text:'Tandoori pizza, lime soda and three dips.', items:['tandoori','lime','dips'],
   at:[[-.6,0,5,.3],[3,-.4,2.3,0],[2.9,1.5,1.5,.2]]},
  {id:'c-crunch', word:'CRUNCH', name:'The Crunch', price:399, wall:'#e2521a', floor:'#bf3d0c', letter:'#fff0d4', ink:'#fff6e6',
   text:'Paneer bucket, samosas, masala fries and a cola.', items:['nuggets','samosa','fries','cola'],
   at:[[-1.3,-.3,3,.1],[.5,1.3,2,.2],[1.6,-.6,2.5,-.2],[3.3,.4,2.1,-.2]]},
  {id:'c-dawat', word:'DAWAT', name:'The Dawat', price:999, wall:'#a9143c', floor:'#870c2d', letter:'#f9b9b0', ink:'#fff0e6',
   text:'A pizza, a burger, a paneer bucket, a cola and a donut. Bring friends.', items:['tandoori','special','nuggets','cola','donut'],
   at:[[0,-1.6,4.4,.3],[-1.1,1,2.5,.2],[-3.1,-.1,2.6,.1],[2.9,.1,2.1,-.2],[1.4,1.6,1.4,.3]]}
];

const LAYERS = [
  ['heel','Toasted heel',52,'Butter side up, straight off the tawa.'],
  ['chutney','Mint chutney',12,'Green, sharp and a little loud.'],
  ['tikki','Aloo tikki',95,'Crisp outside, soft as a pillow inside.'],
  ['cheese','Cheese slice',20,'It melts before you sit down.'],
  ['paneer','Grilled paneer',80,'A whole slab. No crumbs of paneer here.'],
  ['onion','Red onion',18,'You were not going to kiss anyone anyway.'],
  ['tomato','Tomato',44,'Thick slices, because thin ones run away.'],
  ['lettuce','Lettuce',22,'So you can call it a salad.'],
  ['mayo','Garlic mayo',14,'The reason for all those napkins.'],
  ['crown','Sesame crown',56,'Now press gently and open wide.']
];

const SCALE = ['special','paneer','fries','samosa','nuggets','dips','cola','lime','donut'];

const PIZZAS = ['tandoori','corn','marg'];

const OFFERS = [
  {id:'o-do', title:['Do ka','Dum'], price:499, bg:'#a9143c', ray:'#bd1c48', ink:'#ffe9c9', items:['special','cola','special','cola'], text:'Two D Specials and two colas.'},
  {id:'o-party', title:['Pizza','Party'], price:749, bg:'#0d6547', ray:'#117855', ink:'#f7c948', items:['tandoori','lime','corn','lime'], text:'Two full pizzas and two lime sodas.'},
  {id:'o-shaam', title:['Samosa','Shaam'], price:249, bg:'#f5a800', ray:'#ffb81f', ink:'#7d0c2d', items:['samosa','lime','dips','lime','samosa'], text:'Two samosa plates, three dips and two lime sodas.'},
  {id:'o-meetha', title:['Meetha','Mood'], price:299, bg:'#4a1230', ray:'#5a183b', ink:'#f9b9b0', items:['donut','kesar','donut','kesar'], text:'Four donuts, two of each glaze.'}
];

// One lookup for everything that can go in the order.
const CATALOG = {...ITEMS};
for (const c of [...COMBOS, ...OFFERS]) {
  c.name = c.name || c.title.join(' ');
  c.was = c.items.reduce((s, i) => s + ITEMS[i].price, 0);
  c.g = c.items.reduce((s, i) => s + ITEMS[i].g, 0);
  CATALOG[c.id] = c;
}
