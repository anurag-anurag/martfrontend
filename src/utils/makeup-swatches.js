// https://www.lakmeindia.com/products/lakme-9to5-primer-matte-liquid-lip-color-4
const primingMatteLiquidLip = {
  "Beachy Nude": '#6c1615',
  "Brick Nude": '#801f18',
  "Confident Coral": '#e4231b',
  "Crisp Wine": '#8f042c',
  "Deep Maroon": '#7c071a',
  "Driven Red": '#bc0103',
  "Dusty Rose": '#9a2037',
  "Dynamic Purple": '#4f023a',
  "Edgy Mauve": '#87394f',
  "Everyday Pink": '#c2657c',
  "Fiery Scarlet": '#cf1600',
  "Hot Pink": '#810e2f',
  "Hustling Nude": '#c86d79',
  "Intense Latte": '#954038',
  "Mocha": '#842a2b',
  "Mystic Nude": '#972234',
  "Nude Punch": '#c07072',
  "Passion Berry": '#9d0d65',
  "Pink Valentine": '#7c2a2c',
  "Power Pink": '#b61048',
  "Rustic Red": '#760d07',
  "Salmon Pink": '#a93e34',
  "Spicd Capucino": '#d5797d',
  "Strong Espresso": '#6a3e38',
  "Vivid Crimson": '#b30d23',
};

// https://www.lakmeindia.com/products/lakme-9to5-primer-matte-lipstick
const primingMatteLipstick = {
  "Berry Base": '#902e3b',
  "Blush Pink": '#e95d6f',
  "Blushing Nude": '#c7716e',
  "Brick Blush": '#cc503c',
  "Brown Walnut": '#75433c',
  "Burgundy Passion": '#80001e',
  "Caramel Latte": '#ac573f',
  "Cherry Chic": '#962d33',
  "Chocolate Crush": '#835056',
  "Coffee Command": '#96554f',
  "Coral Date": '#e36058',
  "Deep Wine": '#790427',
  "Dusty Pink": '#a26769',
  "Garnet Punch": '#77374f',
  "Iconic Red": '#c6153c',
  "Maroon Mix": '#913446',
  "Mauve Matter": '#aa5b67',
  "Nude Touch": '#a45a54',
  "Peachy Affair": '#d84c54',
  "Pink Party": '#8b4651',
  "Pink Perfect": '#e82c5f',
  "Pink Rose": '#db1d3e',
  "Plum Pink": '#bc2263',
  "Red Coat": '#dd2039',
  "Red Letter": '#de2b31',
  "Red Rust": '#8c2f23',
  "Red Twist": '#d50e16',
  "Red Velvet": '#831033',
  "Rose Day": '#b01645',
  "Roseatte Red": '#a64244',
  "Rosy Sunday": '#ab374c',
  "Ruby Rush": '#d82f4e',
  "Rustic Brown": '#924930',
  "Sangria Weekend": '#713d3d',
  "Scarlet Surge": '#db284e',
};

// https://www.lakmeindia.com/products/lakme-forever-matte-liquid-lip-9
const foreverMatteLiquidLip = {
  "Brown Espresso": '#603b35',
  "Brown Sheer": '#984c4b',
  "Brown Vixen": '#7b4468',
  "Cherry Love": '#c82b4e',
  "Coral Candy": '#d34052',
  "Coral Sense": '#bc5352',
  "Crimson Rose": '#73161e',
  "Fuschia Chic": '#9b3d61',
  "Mauve Ecstasy": '#824354',
  "Mauve Fling": '#8f4f67',
  "Mauve Party": '#6e3c3d',
  "Mauve Petal": '#9f4047',
  "Nude Bloom": '#a56062',
  "Nude Charm": '#a34f53',
  "Nude Dream": '#803a3a',
  "Nude Hue": '#aa6865',
  "Nude Latte": '#b26a59',
  "Nude Myth": '#af5f54',
  "Nude Perk": '#b76f5d',
  "Nude Pink": '#944654',
  "Nude Twist": '#834536',
  "Orange Tango": '#c95440',
  "Pink Ballet": '#b65c64',
  "Pink Dusk": '#975058',
  "Pink Floss": '#d1326a',
  "Pink Glam": '#a0384f',
  "Pink Parfait": '#e07086',
  "Pink Peach": '#af4047',
  "Pink Prom": '#e7387d',
  "Pink Punch": '#b04862',
  "Pink Salt": '#d24449',
  "Pink Trip": '#a63d77',
  "Pink Venus": '#b96969',
  "Pink Vintage": '#e36161',
  "Purple Pout": '#842e55',
  "Red Berry": '#c01a4e',
  "Red Candy": '#bb334e',
  "Red Carpet": '#b22430',
  "Red Cherry": '#7b150a',
  "Red Divine": '#8a2747',
  "Red Drive": '#e32429',
  "Red Icon": '#c16c7d',
  "Red Revival": '#9a101f',
  "Red Sangria": '#751d2d',
  "Red Velvet": '#ad2936',
  "Red Wine": '#822346',
  "Rich Mahogany": '#774669',
  "Rose Wood": '#690b10',
  "Wine Glow": '#7a2350',
  "Wine Touch": '#5c2125',
};

// https://www.lakmeindia.com/products/lakme-9to5-powerplay-priming-foundation
const primingFoundation = {
  "C100 Cool Ivory": '#dea788',
  "C140 Cool Rose": '#dca587',
  "C280 Cool Tan": '#cb956f',
  "C300 Cool Cinnamon": '#d39a6f',
  "C330 Cool Mocha": '#b87e4d',
  "C380 Cool Walnut": '#cb956f',
  "C390 Cool Cocoa": '#a37158',
  "N150 Neutral Light": '#bd8c6d',
  "N200 Neutral Nude": '#d7a67e',
  "N220 Neutral Medium": '#daa67f',
  "N260 Neutral Honey": '#d4a27f',
  "N340 Neutral Almond": '#c0906c',
  "N360 Neutral Chestnut": '#bf8659',
  "W110 Warm Light": '#ebb585',
  "W120 Warm Crème": '#e7b88e',
  "W160 Warm Sand": '#e6a87f',
  "W180 Warm Natural": '#e0ab7f',
  "W230 Warm Wood": '#d2946b',
  "W240 Warm Beige": '#d9a47c',
  "W320 Warm Caramel": '#c49466',
};

function normalizeName(value = '') {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

const shadeAliases = {
  'pink valatine': 'pink valentine',
  'pink valantine': 'pink valentine',
  'valentine pink': 'pink valentine',
  'spiced cappuccino': 'spicd capucino',
  'fuchsia chic': 'fuschia chic',
};

const productRanges = [
  [/\bforever matte\b/, foreverMatteLiquidLip],
  [/\b(?:9\s*(?:to\s*)?5|powerplay)\b.*\bfoundation\b/, primingFoundation],
  [/\b(?:9\s*(?:to\s*)?5|powerplay)\b.*\bliquid lip/, primingMatteLiquidLip],
  [/\b(?:9\s*(?:to\s*)?5|powerplay)\b.*\b(?:lipstick|lip colou?r)\b/, primingMatteLipstick],
].map(([product, swatches]) => {
  const names = new Map();
  for (const [name, color] of Object.entries(swatches)) {
    const label = normalizeName(name);
    names.set(label, color);
    const code = label.match(/^([a-z]\d{3}) (.+)$/);
    if (code) {
      names.set(code[1], color);
      names.set(code[2], color);
    }
  }
  return { product, names };
});

function getSwatch(names, name) {
  if (names.has(name)) return names.get(name);
  const withoutCode = name.replace(/^(?:[a-z]{1,3}\s*)?\d{1,3}\s+/, '');
  return names.get(withoutCode) || names.get(shadeAliases[withoutCode]) || '';
}

export function lookupCatalogueSwatch(value, { name: productName, brand } = {}) {
  const label = normalizeName(value);
  if (!label) return '';
  const brandName = normalizeName(brand);
  const title = normalizeName(productName);
  if (brandName && !/^lakme(?:\s|$)/.test(brandName)) return '';

  const lakme = Boolean(brandName) || /\blakme\b/.test(title);
  const range = lakme && productRanges.find(({ product }) => product.test(title));
  if (range) return getSwatch(range.names, label);

  const withoutCode = label.replace(/^(?:[a-z]{1,3}\s*)?\d{1,3}\s+/, '');
  if (withoutCode === 'pink valentine' || shadeAliases[withoutCode] === 'pink valentine') {
    return primingMatteLiquidLip['Pink Valentine'];
  }
  if (!lakme) return '';

  const matches = new Set(productRanges.map(({ names }) => getSwatch(names, label)).filter(Boolean));
  return matches.size === 1 ? matches.values().next().value : '';
}
