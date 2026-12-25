/* Everything that is for sale. a / b = the two threads of the silk, c = border colour,
   m = motif: 0 plain 1 mango 2 checks 3 stripes 4 lattice 5 coins 6 lotus 7 waves. Prices are samples. */
(function () {
  const rows = [
    // name, kind, colour, price, a, b, c, motif
    ['Magenta Mango', 'Kanjivaram', 'Pink', 29800, '#b01268', '#5a1fa0', '#3b1370', 1],
    ['Kumkum Lattice', 'Kanjivaram', 'Red', 34500, '#a3122a', '#d9481c', '#0f5a3c', 4],
    ['Peacock Checks', 'Kanjivaram', 'Blue', 27200, '#0f7f7a', '#0b3f86', '#b5174e', 2],
    ['Turmeric Lotus', 'Kanjivaram', 'Gold', 31400, '#e8a11c', '#d1541a', '#8c1030', 6],
    ['Parrot Coins', 'Kanjivaram', 'Green', 24600, '#2f8f2e', '#0d5b4d', '#a3122a', 5],
    ['Midnight Waves', 'Kanjivaram', 'Blue', 28900, '#1b2a7a', '#4a1470', '#b8860f', 7],
    ['Rose Temple', 'Kanjivaram', 'Pink', 22800, '#e0527e', '#b8245a', '#17594a', 0],
    ['Wine Jaal', 'Banarasi', 'Purple', 38600, '#6a1038', '#3a0d4e', '#a8671a', 4],
    ['Ivory Butidar', 'Banarasi', 'Ivory', 26900, '#efe3c8', '#d8b98a', '#a3122a', 1],
    ['Emerald Jaal', 'Banarasi', 'Green', 36200, '#0a6b46', '#063f4a', '#7a1038', 4],
    ['Rani Lotus', 'Banarasi', 'Pink', 33700, '#d01668', '#8b1190', '#0b3f86', 6],
    ['Sindoor Butidar', 'Banarasi', 'Red', 30500, '#c21f1f', '#7d0f33', '#c98a1c', 1],
    ['Sapphire Coins', 'Banarasi', 'Blue', 25400, '#1849a8', '#0d2466', '#a3122a', 5],
    ['Marigold Stripe', 'Banarasi', 'Gold', 21900, '#f0a61e', '#e0701a', '#6a1038', 3],
    ['Paithan Peacock', 'Paithani', 'Purple', 42800, '#6b1fa0', '#b3186b', '#0d7a54', 5],
    ['Leaf & Rani', 'Paithani', 'Green', 39900, '#3f9a34', '#0f6a58', '#c01368', 1],
    ['Orange Dawn', 'Paithani', 'Orange', 35600, '#ec6a1c', '#c8252a', '#5a1fa0', 5],
    ['Deep Lagoon', 'Paithani', 'Blue', 41200, '#0c6a86', '#0a3a5c', '#c8462a', 6],
    ['Brinjal Coins', 'Paithani', 'Purple', 37300, '#4b1258', '#7a1748', '#c98a1c', 5],
    ['Lotus Pond', 'Paithani', 'Pink', 40400, '#e8708e', '#c42c68', '#0b5b56', 6],
    ['Sunlit Gold', 'Paithani', 'Gold', 44500, '#e6b23a', '#c8862a', '#a3122a', 1],
    ['Honey Tussar', 'Tussar', 'Gold', 14800, '#d9b070', '#b07a3c', '#7a1a28', 3],
    ['Clay Waves', 'Tussar', 'Orange', 13600, '#c8683c', '#9a3f24', '#1f4a44', 7],
    ['Forest Tussar', 'Tussar', 'Green', 15900, '#5d7a3a', '#33502c', '#b8501c', 5],
    ['Sand Checks', 'Tussar', 'Ivory', 12900, '#e2cda4', '#c4a070', '#5a1f3c', 2],
    ['Indigo Tussar', 'Tussar', 'Blue', 16400, '#35498a', '#222b5a', '#c8862a', 7],
    ['Madder Stripe', 'Tussar', 'Red', 14200, '#a83a34', '#742024', '#c9a050', 3],
    ['Dusk Tussar', 'Tussar', 'Purple', 15200, '#805078', '#543050', '#c8862a', 0],
    ['Scarlet Checks', 'Gadwal', 'Red', 18600, '#c8182c', '#e2551c', '#123a6b', 2],
    ['Mint Checks', 'Gadwal', 'Green', 17800, '#58b890', '#2a8a78', '#a3122a', 2],
    ['Cream & Kumkum', 'Gadwal', 'Ivory', 19400, '#f3ead4', '#dcc69c', '#b0142c', 5],
    ['Violet Checks', 'Gadwal', 'Purple', 18900, '#7a3cc0', '#48209a', '#d9871c', 2],
    ['Tangerine Coins', 'Gadwal', 'Orange', 17200, '#f0802a', '#d84a24', '#1c6a4a', 5],
    ['Sky & Rose', 'Gadwal', 'Blue', 18200, '#4a9ad0', '#2a62a8', '#c0265c', 3],
    ['Blush Coins', 'Gadwal', 'Pink', 16900, '#f0a0b0', '#d86a88', '#6a1f78', 5],
    ['Crimson Weft', 'Mysore', 'Red', 11800, '#b8142c', '#8a0f38', '#c9952c', 0],
    ['Royal Plain', 'Mysore', 'Purple', 11200, '#5424a0', '#2f1670', '#c9952c', 0],
    ['Lime Drape', 'Mysore', 'Green', 10800, '#9ab82c', '#5a8a24', '#8a1450', 0],
    ['Coral Drape', 'Mysore', 'Orange', 10900, '#f27a54', '#d84a4a', '#7a1a5a', 0],
    ['Ocean Drape', 'Mysore', 'Blue', 11600, '#1a84a8', '#14508c', '#d0902a', 0],
    ['Pearl Drape', 'Mysore', 'Ivory', 12400, '#f0e8dc', '#d4c4b0', '#b8862f', 0],
    ['Fuchsia Drape', 'Mysore', 'Pink', 11400, '#d8208c', '#a0148c', '#d0902a', 0]
  ];
  D.sarees = rows.map(([name, kind, colour, price, a, b, c, m], i) => ({ id: 's' + i, name, kind, colour, price, a, b, c, m }));
  const at = n => D.sarees.find(s => s.name === n);
  D.colours = { Red: '#b8142c', Pink: '#d8207a', Orange: '#ec6a1c', Gold: '#e0a52a', Green: '#1f8a4a', Blue: '#1849a8', Purple: '#5f2496', Ivory: '#efe3c8' };
  D.hero = ['Magenta Mango', 'Kumkum Lattice', 'Peacock Checks', 'Turmeric Lotus', 'Emerald Jaal', 'Midnight Waves', 'Orange Dawn', 'Rani Lotus'].map(at);
  D.moods = [
    ['Temple morning', 'Turmeric Lotus', '#sarees', '#f7dfae', '#d79a4e'], ['Wedding night', 'Kumkum Lattice', '#bridal', '#f3c0a4', '#a8442e'],
    ['Garden lunch', 'Leaf & Rani', '#look', '#e3ecc4', '#8fae6a'], ['City evening', 'Sapphire Coins', '#rack', '#c6d6ee', '#5f7fb8'],
    ['Festival lights', 'Rani Lotus', '#motion', '#f6c8dc', '#c25a8c'], ['Quiet Sunday', 'Ivory Butidar', '#loom', '#efe6d6', '#b79a78']
  ].map(([name, s, to, w1, w2]) => ({ name, s: at(s), to, w1, w2 }));
  D.looks = [['The Muhurtham', 'Kumkum Lattice', 1], ['The Reception', 'Wine Jaal', 1], ['The Sangeet', 'Rani Lotus', 0], ['The Haldi', 'Sunlit Gold', 0],
    ['The Mehendi', 'Emerald Jaal', 0], ['The Office Diwali', 'Peacock Checks', 0], ['The Housewarming', 'Orange Dawn', 1], ['The First Dance', 'Paithan Peacock', 1]]
    .map(([name, s, long], i) => ({ id: 'l' + i, name, s: at(s), long, skin: [1, 0, 2, 1, 3, 0, 2, 1][i], hair: i % 2, flip: i % 3 === 1,
      pieces: [['Saree', at(s).price], ['Blouse', 3200 + i * 150], ['Necklace', 8600 + i * 420], ['Earrings', 2900 + i * 130], ['Bangles', 2400 + i * 110], ['Waist belt', 5200 + i * 260]] }));
  D.muse = ['Paithan Peacock', 'Scarlet Checks', 'Deep Lagoon', 'Honey Tussar', 'Fuchsia Drape', 'Emerald Jaal', 'Marigold Stripe', 'Wine Jaal', 'Sky & Rose', 'Cream & Kumkum'].map(at);
  const rk = (type, names, price) => names.map((n, i) => { const s = at(n); return { id: type[0] + i, type, s, name: s.name + (type === 'Saree' ? '' : ' ' + type.toLowerCase()), price: price ? price + i * 180 : s.price }; });
  D.rack = [];
  const R = [rk('Saree', ['Scarlet Checks', 'Peacock Checks', 'Marigold Stripe', 'Emerald Jaal', 'Magenta Mango', 'Ivory Butidar', 'Midnight Waves', 'Clay Waves', 'Lotus Pond', 'Violet Checks']),
    rk('Blouse', ['Turmeric Lotus', 'Rani Lotus', 'Sapphire Coins', 'Crimson Weft', 'Parrot Coins', 'Brinjal Coins', 'Pearl Drape', 'Tangerine Coins'], 2900),
    rk('Dupatta', ['Orange Dawn', 'Mint Checks', 'Wine Jaal', 'Sky & Rose', 'Sunlit Gold', 'Blush Coins', 'Ocean Drape'], 4200)];
  for (let i = 0; i < 10; i++) R.forEach(l => l[i] && D.rack.push(l[i]));
  D.films = [['The drop', 'Kumkum Lattice', 'Six yards let go from the top of the stairs.'], ['Monsoon wind', 'Peacock Checks', 'What a window does to a checked silk.'], ['Two threads', 'Magenta Mango', 'Pink one way, violet the other. Same cloth.'], ['Gold hour', 'Turmeric Lotus', 'Zari wakes up when the sun gets low.'], ['Lattice, slowly', 'Emerald Jaal', 'One fold crossing a Banarasi jaal.']]
    .map(([name, s, text]) => ({ name, s: at(s), text }));
  D.brides = ['Kumkum Lattice', 'Sunlit Gold', 'Rani Lotus', 'Emerald Jaal', 'Sindoor Butidar', 'Paithan Peacock', 'Wine Jaal'].map(at);
  D.loomSilks = ['Crimson Weft', 'Turmeric Lotus', 'Emerald Jaal', 'Magenta Mango', 'Peacock Checks', 'Midnight Waves', 'Ivory Butidar', 'Orange Dawn'].map(at);
  D.ribbon = ['Every silk on this page is drawn live', 'Two threads, one lamp', '42 sarees in one row', 'Full looks at 10% less', 'Weave three silks into one'];
})();
