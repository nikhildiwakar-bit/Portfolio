/* D Restaurant: everything the owner will want to change lives in this file. */
window.D = {};
D.config = {
  name: 'D Restaurant',
  // WhatsApp number with country code, digits only, e.g. '919800000000'.
  // While it is empty a booking is only shown on screen and is not sent anywhere.
  whatsapp: '',
  phone: '+91 00000 55555',
  address: 'Lakeside Road, your city',
  hours: [['Monday to Thursday', '5 pm to 11 pm'], ['Friday to Sunday', '5 pm to midnight']],
  sample: true // shows the "sample details" notes; set to false when your real details are in
};

/* x and z are metres on the floor. status: free | held | taken */
D.levels = [
  { id: 'hearth', key: 'G', name: 'The Hearth', where: 'Ground floor', about: 'Open kitchen, live fire, and a counter in front of it.',
    spots: [
      { name: "Chef's counter", at: [0, 1.7, .9], look: [0, 1.35, -5] },
      { name: 'By the window', at: [6.2, 1.6, .2], look: [-2, 1.1, 5.5] }],
    tables: [
      { id: 'H1', x: -7.6, z: 1.4, n: 2 }, { id: 'H2', x: -5.2, z: 4.3, n: 4, status: 'taken' }, { id: 'H3', x: -1.9, z: 5.5, n: 2 },
      { id: 'H4', x: 1.9, z: 5.5, n: 2, status: 'held' }, { id: 'H5', x: 5.2, z: 4.3, n: 4 }, { id: 'H6', x: 7.6, z: 1.4, n: 2 }] },
  { id: 'dining', key: '1', name: 'The Dining Room', where: 'First floor', about: 'Round tables under a living tree, with the lake on three sides.',
    spots: [
      { name: 'Under the tree', at: [2.9, 1.65, -3.2], look: [-3, 1.3, 3.5] },
      { name: 'Wine wall', at: [-1.5, 1.65, 2.1], look: [-3.6, 1.5, -7] }],
    tables: [
      { id: 'D1', x: -7.6, z: .4, n: 4 }, { id: 'D2', x: -5.7, z: 3.7, n: 4 }, { id: 'D3', x: -2, z: 5.2, n: 2, status: 'taken' },
      { id: 'D4', x: 2, z: 5.2, n: 2 }, { id: 'D5', x: 5.7, z: 3.7, n: 4, status: 'taken' }, { id: 'D6', x: 7.6, z: .4, n: 4 },
      { id: 'D7', x: -3.7, z: -.6, n: 4, status: 'held' }, { id: 'D8', x: 4, z: -.6, n: 4 }] },
  { id: 'private', key: '2', name: 'The Long Table', where: 'Second floor', about: 'One table for fourteen, and a lounge by the fireplace.',
    spots: [
      { name: 'Head of the table', at: [-6, 1.7, 2.3], look: [2, .95, 2.3] },
      { name: 'Fireside lounge', at: [3, 1.6, -1.3], look: [6.2, 1, -6] }],
    tables: [
      { id: 'L1', x: 0, z: 2.3, n: 14, long: true }, { id: 'L2', x: -6.6, z: -3, n: 6, status: 'held' }, { id: 'L3', x: -2.4, z: -3.6, n: 4 }] },
  { id: 'rooftop', key: 'R', name: 'The Rooftop', where: 'Open air', about: 'A round bar, a fire bowl and string lights above the trees.',
    spots: [
      { name: 'At the bar', at: [0, 1.7, 1.7], look: [0, 1.25, -3.5] },
      { name: 'Fire bowl', at: [7, 1.6, -2.4], look: [3.5, .6, 3.5] }],
    tables: [
      { id: 'R1', x: -7.4, z: .6, n: 2 }, { id: 'R2', x: -5.3, z: 3.5, n: 4 }, { id: 'R3', x: -1.9, z: 5.3, n: 2, status: 'taken' },
      { id: 'R4', x: 1.7, z: 5.3, n: 2 }, { id: 'R5', x: -7, z: -3.8, n: 4 }] }
];

/* veg: true shows the green mark, false the red one */
D.menu = [
  { name: 'Small plates', items: [
    ['Charred corn ribs', 'Smoked butter, lime, chilli salt', 320, true],
    ['Tandoori broccoli', 'Almond cream, burnt garlic', 380, true],
    ['Beetroot galouti', 'Saffron bread, pickled onion', 420, true],
    ['Lake prawns', 'Curry leaf, coconut, raw mango', 640, false]] },
  { name: 'From the fire', items: [
    ['Ember paneer', 'Whole block, fenugreek, tomato ash', 560, true],
    ['Coal-roast cauliflower', 'Cashew korma, crisp shallots', 520, true],
    ['Hearth chicken', 'Overnight yoghurt, black pepper jus', 720, false],
    ['Lamb shoulder for two', 'Slow fire, mint, bone broth rice', 1480, false]] },
  { name: 'Slow pots', items: [
    ['Dal D', 'Black lentils, eighteen hours, white butter', 440, true],
    ['Forest mushroom pulao', 'Aged basmati, brown onion', 540, true],
    ['Fish moilee', 'Coconut, turmeric, green chilli', 760, false]] },
  { name: 'Sweet', items: [
    ['Smoked jaggery tart', 'Sesame, sea salt cream', 340, true],
    ['Saffron milk cake', 'Pistachio, rose', 320, true],
    ['Mango and lime ice', 'Black salt', 260, true]] },
  { name: 'Drinks', items: [
    ['Garden cooler', 'Cucumber, basil, tonic', 240, true],
    ['Smoked pineapple soda', 'Jaggery, lime', 260, true],
    ['Filter coffee', 'Chicory, hot milk', 160, true]] }
];
