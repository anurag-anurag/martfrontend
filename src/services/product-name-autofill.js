import { ALL_UNITS } from '../../Shared/pricing.mjs';

const KNOWN_BRANDS = [
  'Head & Shoulders',
  'Dr. Morepen',
  'Johnson & Johnson',
  'Mother Dairy',
  'Tata Salt',
  'Tata Tea',
  'Red Label',
  'Taj Mahal',
  'Surf Excel',
  'Clinic Plus',
  'Good Knight',
  'Kissan',
  'Ching\'s',
  'Haldiram',
  'Bikano',
  'Britannia',
  'Cadbury',
  'Aashirvaad',
  'Fortune',
  'Saffola',
  'Patanjali',
  'Himalaya',
  'Cetaphil',
  'Bioderma',
  'Mamaearth',
  'Plum',
  'Minimalist',
  'Vaseline',
  'Lakme',
  'Maybelline',
  'Loreal',
  'Garnier',
  'Glow & Lovely',
  'Fair & Lovely',
  'Nivea',
  'Dove',
  'Pears',
  'Lux',
  'Lifebuoy',
  'Dettol',
  'Santoor',
  'Cinthol',
  'Colgate',
  'Pepsodent',
  'Sensodyne',
  'CloseUp',
  'Pantene',
  'Sunsilk',
  'Tresemme',
  'Parachute',
  'Dabur',
  'Baidyanath',
  'Maggi',
  'Yippee',
  'Knorr',
  'Parle',
  'Sunfeast',
  'Oreo',
  'Bourbon',
  'Lays',
  'Kurkure',
  'Bingo',
  'Amul',
  'Nestle',
  'Nescafe',
  'Bru',
  'Bournvita',
  'Horlicks',
  'Frooti',
  'Maaza',
  'Real',
  'Tropicana',
  'Tata',
  'MDH',
  'Everest',
  'Catch',
  'MTR',
  'Harpic',
  'Lizol',
  'Colin',
  'Vim',
  'Pril',
  'Ariel',
  'Tide',
  'Rin',
  'Wheel',
  'Comfort',
  'Odonil',
  'Mortein',
  'Vicks',
  'Moov',
  'Volini',
  'Pampers',
  'MamyPoko',
  'Whisper',
  'Stayfree',
  'Classmate',
  'Cello',
  'Reynolds',
  'Faber-Castell',
  'Domz',
  'Apsara',
  'Nataraj',
];

const CATEGORY_HINTS = [
  { match: /skin|lotion|cleanser|moistur|face\s?wash|sunscreen|serum|cream|toner|scrub|aloe/i, keys: ['skin care', 'skincare', 'personal', 'beauty', 'daily'] },
  { match: /shampoo|conditioner|hair\s?oil|hair\s?serum|hair/i, keys: ['hair care', 'haircare', 'personal', 'daily'] },
  { match: /perfume|deo|deodorant|fragrance|attar|mist|cologne/i, keys: ['perfumes', 'fragrance', 'personal'] },
  { match: /lipstick|kajal|liner|mascara|foundation|compact|makeup|nail/i, keys: ['makeup', 'cosmetics', 'personal'] },
  { match: /purse|handbag|wallet|clutch|tote/i, keys: ['women purses', 'purse', 'bag', 'misc'] },
  { match: /toy|doll|puzzle|car|lego|game|teddy|ball/i, keys: ['toys', 'gift'] },
  { match: /gift|hamper|bouquet|wrapping|greeting/i, keys: ['gift items', 'gift'] },
  { match: /notebook|pen|pencil|eraser|sharpener|ruler|school|book|crayon|bag/i, keys: ['school essentials', 'stationery', 'misc'] },
  { match: /detergent|surf|harpic|lizol|vim|pril|phenyl|cleaner|dishwash|sponge|mop|broom|bleach/i, keys: ['cleaning', 'household', 'daily'] },
  { match: /tawa|kadai|pan|spoon|knife|container|bottle|flask|tiffin|plate|bowl|mug|bucket|plastic/i, keys: ['kitchen', 'plastic', 'household'] },
  { match: /soap|toothpaste|toothbrush|mouthwash|sanitizer|pad|diaper|shav|razor|talc/i, keys: ['personal care', 'personal', 'daily', 'skin care'] },
  { match: /rice|basmati|dal|atta|flour|besan|sooji|poha|oil|ghee|butter|sugar|salt|tea|coffee|masala|spice|noodle|chowmein|maggi|pasta|biscuit|chips|namkeen|chocolate|jam|sauce|milk|honey|oats/i, keys: ['grocery', 'food', 'pantry', 'daily'] },
];

const UNIT_RULES = [
  { match: /\b\d+(?:\.\d+)?\s?(?:kg|kilogram)\b/i, unit: 'kilogram' },
  { match: /\b\d+(?:\.\d+)?\s?(?:l|ltr|litre|liter)\b/i, unit: 'litre' },
  { match: /\b(?:shampoo|lotion|cleanser|toner|serum|syrup|oil|vinegar|ketchup|sauce|juice|honey)\b/i, unit: 'bottle' },
  { match: /\b(?:rice|dal|atta|flour|noodle|chowmein|maggi|chips|namkeen|biscuit|tea|coffee|sugar|salt|masala|pouch|pack)\b/i, unit: 'packet' },
  { match: /\b(?:sachet|pouch)\b/i, unit: 'sachet' },
  { match: /\b(?:cereal|tea\s*box|tissue|diaper|choco|gift\s*box|kit)\b/i, unit: 'box' },
];

const DESCRIPTION_TYPES = [
  [/\bserum cream\b/i, 'serum cream'],
  [/\bface\s*wash\b/i, 'face wash'],
  [/\bbody\s*wash\b/i, 'body wash'],
  [/\b(?:sunscreen|sunblock)\b/i, 'sunscreen'],
  [/\b(?:cleansing balm|cleanser)\b/i, 'cleanser'],
  [/\b(?:moisturi[sz]er|moisturi[sz]ing cream)\b/i, 'moisturiser'],
  [/\b(?:retinol|retinal|hair|face|night|day|eye)\s+serum\b|\bserum\b/i, 'serum'],
  [/\bshampoo\b/i, 'shampoo'],
  [/\bconditioner\b/i, 'conditioner'],
  [/\b(?:lip\s?stick|lip\s?tint)\b/i, 'lip colour'],
  [/\b(?:face powder|compact)\b/i, 'face powder'],
  [/\b(?:face cream|hand cream|body lotion|hair oil|face oil|lotion|mascara|eyeliner|kajal|foundation|deodorant|perfume|soap)\b/i],
];

const NAME_FEATURES = [
  [/\bbrightening\b/i, 'brightening'],
  [/\b(?:hydrating|hydration)\b/i, 'hydrating'],
  [/\bmoisturi[sz]ing\b/i, 'moisturising'],
  [/\b(?:matte|mattifying)\b/i, 'matte finish'],
  [/\bwaterproof\b/i, 'waterproof'],
  [/\bfragrance[-\s]+free\b/i, 'fragrance-free'],
  [/\b(?:anti[-\s]+dandruff|dandruff control)\b/i, 'dandruff control'],
  [/\b(?:dark[-\s]+spots?|anti[-\s]+spot)\b/i, 'dark spot care'],
  [/\b(?:wide[-\s]+spectrum|broad[-\s]+spectrum)\b/i, 'broad-spectrum'],
];

const NAME_ACTIVES = [
  [/\b(?:niacinamide|nicotinamide)\b/i, 'Niacinamide (Vitamin B3)'],
  [/\bretinol\b/i, 'Retinol (Vitamin A)'],
  [/\bretinal(?:dehyde)?\b/i, 'Retinal (Vitamin A)'],
  [/\bpanthenol\b/i, 'Panthenol (provitamin B5)'],
  [/\b(?:hyaluronic acid|salicylic acid|ferulic acid|glycolic acid|azelaic acid|kojic acid|aloe vera|yuzu lemon|ceramides?|biotin)\b/gi],
];

const VITAMIN_CODE = '(?:b\\s*(?:1[02]|[1235679])|d\\s*[23]|k\\s*[12])(?!\\w|\\s*%)|[a-ek](?!\\w)';
const VITAMIN_GROUP = new RegExp(
  '\\bvit(?:amin)?s?\\.?\\s*(' + VITAMIN_CODE + ')((?:\\s*(?:,\\s*(?:and\\s+)?|\\+|&|/|\\band\\b)\\s*(?:' + VITAMIN_CODE + '))*)',
  'gi',
);
const VITAMIN_IN_LIST = new RegExp('\\b(?:' + VITAMIN_CODE + ')', 'gi');

function statedAsAbsent(name, match) {
  const before = name.slice(0, match.index);
  const after = name.slice(match.index + match[0].length);
  return /\b(?:free\s+(?:of|from)|without|no|0\s*%)\s*$/i.test(before) || /^[-\s]+free\b/i.test(after);
}

export function draftProductDescription(name, packSize = '') {
  const result = [];
  const type = DESCRIPTION_TYPES.find(([pattern]) => pattern.test(name));
  const label = type && (type[1] || name.match(type[0])[0].toLowerCase());
  const features = NAME_FEATURES.filter(([pattern]) => pattern.test(name)).map(([, feature]) => feature);
  const spf = name.match(/\bSPF\s*(\d{1,3}\+?)/i)?.[1];
  if (spf) features.push('SPF ' + spf);
  else if (/\bUV\b/i.test(name)) features.push('UV variant');
  if (label) result.push('Product type — ' + label + '.');
  if (features.length) result.push('Highlights — ' + features.join(', ') + '.');

  const vitamins = new Set();
  for (const match of name.matchAll(VITAMIN_GROUP)) {
    if (statedAsAbsent(name, match)) continue;
    const [, first, rest] = match;
    const extra = rest.match(VITAMIN_IN_LIST) || [];
    for (const vitamin of [first, ...extra]) vitamins.add('Vitamin ' + vitamin.replace(/\s+/g, '').toUpperCase());
  }
  const actives = new Set();
  for (const [pattern, display] of NAME_ACTIVES) {
    if (display) {
      const match = pattern.exec(name);
      if (!match || statedAsAbsent(name, match)) continue;
      actives.add(display);
      const alias = display.match(/Vitamin [A-Z]\d*/i)?.[0];
      if (alias) vitamins.delete(alias);
    } else {
      for (const match of name.matchAll(pattern)) {
        if (!statedAsAbsent(name, match)) actives.add(match[0].toLowerCase().replace(/^./, letter => letter.toUpperCase()));
      }
    }
  }
  if (vitamins.size || actives.size) result.push('Vitamins and actives named — ' + [...vitamins, ...actives].join(', ') + '.');
  const sizeInName = name.match(/\b(\d+(?:\.\d+)?)\s*(ml|g|gm|kg|l|ltr|litre|pcs)\b/i);
  const size = sizeInName ? sizeInName[1] + ' ' + sizeInName[2].toLowerCase() : packSize;
  if (size) result.push('Pack size — ' + size + '.');
  return result.length ? result.join(' ') : name;
}

function findCategory(name, categories = []) {
  const parents = categories.filter((c) => !c.parent);
  if (!parents.length) return null;

  for (const rule of CATEGORY_HINTS) {
    if (!rule.match.test(name)) continue;
    for (const key of rule.keys) {
      const hit = parents.find((c) => c.name.toLowerCase().includes(key));
      if (hit) return hit;
    }
  }
  return null;
}

function inferTaxHint(name) {
  const s = name.toLowerCase();
  if (/\b(?:atta|flour|rice|dal|pulse|milk|salt|sugar|vegetable|fruit)\b/.test(s)) return '0';
  if (/\b(?:tea|coffee|masala|spice|oil|ghee|biscuit|noodle|namkeen|paneer|honey)\b/.test(s)) return '5';
  if (/\b(?:butter|cheese|juice|jam|sauce|pickle|snack)\b/.test(s)) return '12';
  if (/\b(?:soap|shampoo|lotion|cleanser|perfume|deo|cream|detergent|cleaner|toothpaste|makeup|chocolate)\b/.test(s)) return '18';
  return '';
}

export function suggestFromProductName(rawName, categories = []) {
  const name = String(rawName || '').trim();
  if (name.length < 3) return null;

  const lower = name.toLowerCase();
  const brand = KNOWN_BRANDS.find((candidate) => new RegExp(`\\b${candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(name)) || '';
  const matchedCat = findCategory(name, categories);
  const unitHit = UNIT_RULES.find((rule) => rule.match.test(lower) && ALL_UNITS.includes(rule.unit));
  const sizeMatch = name.match(/\b(\d+(?:\.\d+)?\s?(?:ml|l|ltr|litre|g|gm|kg|pcs|pack))\b/i);
  const sizeLabel = sizeMatch ? sizeMatch[1] : '';

  const tokens = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const tagList = [...new Set([
    brand.toLowerCase(),
    matchedCat?.name?.toLowerCase(),
    sizeLabel.toLowerCase().replace(/\s+/g, ''),
    ...tokens.slice(0, 4),
  ].filter(Boolean))];

  return {
    brand,
    category: matchedCat?._id || '',
    categoryName: matchedCat?.name || '',
    unit: unitHit?.unit || '',
    tax: inferTaxHint(name),
    tags: tagList.slice(0, 5).join(', '),
    searchKeywords: [...new Set([lower, ...tagList])].slice(0, 6).join(', '),
  };
}
