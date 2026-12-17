import { lookupPaletteSwatch } from './makeup-palette.js';

export const shadePresets = [
  ['Crimson Red', '#b91c1c'], ['Rose Pink', '#ec4899'], ['Nude Beige', '#d6a585'],
  ['Coral Peach', '#f97316'], ['Berry Plum', '#7e22ce'], ['Natural Ivory', '#f3d6c1'],
  ['Warm Honey', '#e3a677'], ['Mocha Brown', '#6d4c41'], ['Pearl White', '#f5f5f4'],
  ['Gloss Black', '#18181b'], ['Royal Gold', '#eab308'],
];

const makeupColors = {
  'golden tint': '#c99a42', 'rose gold': '#b76e79', 'champagne gold': '#e4c890',
  'blushing red': '#cb5963', 'brick red': '#a34438', 'cherry red': '#b81e40',
  'dusty rose': '#b77c88', 'old rose': '#bc7b84', 'rose nude': '#b97d78',
  'peach nude': '#d59b83', 'nude pink': '#c78e91', 'warm nude': '#cc9a76',
  'natural beige': '#c7a385', 'golden beige': '#c7a06b', 'natural buff': '#caac89',
  'warm sand': '#e6a875', 'espresso': '#493128', 'mocha': '#775347',
  'cocoa': '#74493b', 'cappuccino': '#a77a65', 'truffle': '#68463e', 'chestnut': '#914e3e',
  'caramel': '#ad754d', 'toffee': '#ad7951', 'hazelnut': '#af7d61', 'almond': '#d1ac8f',
  'honey': '#bd8a56', 'tan': '#b88665', 'sand': '#d0b092', 'buff': '#d5b497',
  'nude': '#c99783', 'beige': '#c9a98b', 'taupe': '#947c74', 'porcelain': '#fff0de',
  'ivory': '#eed4bc', 'vanilla': '#ecd5b6', 'bisque': '#e8bd9f', 'cream': '#f4e0c6',
  'fair': '#f0cfb8', 'almondine': '#c8a188', 'olive': '#84845a', 'peach': '#ed9c82',
  'coral': '#e87263', 'apricot': '#eaa07d', 'terracotta': '#b6634e', 'rust': '#a44f36',
  'rose': '#c26379', 'rosewood': '#98545d', 'blush': '#dc8496', 'salmon': '#e98c84',
  'mauve': '#a36e8b', 'mulberry': '#7e395f', 'plum': '#74425f', 'berry': '#8e3e60',
  'raspberry': '#b53261', 'fuchsia': '#d52f81', 'magenta': '#c22978',
  'wine': '#732b43', 'burgundy': '#6e273e', 'maroon': '#742c38', 'oxblood': '#561f29',
  'ruby': '#b22242', 'scarlet': '#cf2a37', 'crimson': '#b5233d', 'cherry': '#b82b47',
  'gold': '#c59a46', 'golden': '#c59a46', 'gilded': '#c59a46', 'champagne': '#e7cfa4',
  'bronze': '#a56e49', 'copper': '#b66e50', 'amber': '#c78838',
  'silver': '#aeadb6', 'pearl': '#ece6de', 'onyx': '#232126', 'charcoal': '#424047',
  'lilac': '#b294bd', 'lavender': '#b3a0cf', 'navy': '#27354f', 'teal': '#267b7c',
  'mint': '#87b7a0', 'turquoise': '#48a6a4', 'emerald': '#328168', 'sage': '#8f9b80',
  'rosegold': '#b76e79', 'burgandy': '#6e273e', 'mouve': '#a36e8b',
  'laal': '#c5223e', 'lal': '#c5223e', 'gulabi': '#d3638b', 'gulaabi': '#d3638b',
  'sunahra': '#c59a46', 'sunehra': '#c59a46', 'bhura': '#8b5e48',
  'लाल': '#c5223e', 'गुलाबी': '#d3638b', 'सुनहरा': '#c59a46', 'भूरा': '#8b5e48',
};

for (const [name, color] of shadePresets) makeupColors[name.toLowerCase()] = color;

const basicColors = {
  red: '#ff0000', pink: '#ffc0cb', brown: '#a52a2a', orange: '#ffa500',
  yellow: '#ffff00', purple: '#800080', violet: '#ee82ee', blue: '#0000ff',
  green: '#008000', black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080',
};

function normalizeShadeHex(value) {
  const hex = value.trim().replace(/^#/, '').toLowerCase();
  if (/^[a-f\d]{6}$/.test(hex)) return '#' + hex;
  if (/^[a-f\d]{3}$/.test(hex)) return '#' + [...hex].map(digit => digit.repeat(2)).join('');
  return '';
}

function namedColor(name) {
  const cssName = name.replaceAll(' ', '');
  if (!/^[a-z]+$/.test(cssName) || !globalThis.CSS?.supports('color', cssName)) return '';
  const context = globalThis.document?.createElement('canvas').getContext('2d');
  if (!context) return '';
  context.fillStyle = '#010203';
  context.fillStyle = cssName;
  return context.fillStyle === '#010203' ? '' : normalizeShadeHex(context.fillStyle);
}

function mix(color, target, weight) {
  const rgb = color.match(/[a-f\d]{2}/g).map(channel => parseInt(channel, 16));
  return '#' + rgb.map((channel, index) => Math.round(channel * (1 - weight) + target[index] * weight).toString(16).padStart(2, '0')).join('');
}

export function resolveShadeColor(value, productTypeHints = []) {
  const words = value.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  const name = words.join(' ');
  const paletteMatch = lookupPaletteSwatch(name, productTypeHints, value);
  if (paletteMatch) return paletteMatch;
  if (!name) return '';
  const exact = (Object.hasOwn(makeupColors, name) && makeupColors[name]) ||
    (Object.hasOwn(basicColors, name) && basicColors[name]);
  if (exact) return exact;
  const standard = namedColor(name);
  if (standard) return standard;

  let color = '';
  for (let end = words.length; end > 0 && !color; end -= 1) {
    const pair = words.slice(Math.max(0, end - 2), end).join(' ');
    const word = words[end - 1];
    color = (Object.hasOwn(makeupColors, pair) && makeupColors[pair]) ||
      (Object.hasOwn(makeupColors, word) && makeupColors[word]) ||
      (Object.hasOwn(basicColors, word) && basicColors[word]) || namedColor(word);
  }
  if (!color) return '';

  const has = (...options) => options.some(option => words.includes(option));
  if (has('deep', 'dark', 'rich')) color = mix(color, [26, 11, 21], .28);
  else if (has('light', 'pale', 'soft', 'pastel', 'baby', 'blushing')) color = mix(color, [255, 235, 229], .35);
  if (has('warm')) color = mix(color, [225, 147, 73], .14);
  else if (has('cool')) color = mix(color, [145, 125, 175], .12);
  return color;
}
