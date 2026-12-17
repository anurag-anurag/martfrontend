import { mkdir, writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { fileURLToPath, URL } from 'node:url';
import sharp from 'sharp';
import { categoryArt, heroArt } from '../src/constants/creative-art.js';

const output = new URL('../public/media/creative/', import.meta.url);
await mkdir(output, { recursive: true });
const palettes = {
  rose: ['#f4c6ca', '#b4769b', '#642d5a'], lilac: ['#e5cafa', '#9f83c4', '#543468'],
  gold: ['#ffe4aa', '#d6a86c', '#744a35'], green: ['#d7edbc', '#92b38e', '#3b695c'],
};
const payload = {
  bottle: '<rect x="24" y="14" width="52" height="20" rx="7" fill="url(#metal)"/><path d="M15 47q0-12 19-18h32q19 6 19 18v68q0 12-12 12H27q-12 0-12-12Z" fill="url(#body)"/><rect x="28" y="66" width="44" height="34" rx="8" fill="#fff8e7" opacity=".6"/><path d="M41 83h18m-14 7h9" stroke="#59405a" stroke-opacity=".32" stroke-width="2" stroke-linecap="round"/>',
  jar: '<rect x="9" y="53" width="82" height="59" rx="16" fill="url(#body)"/><path d="M12 53h76v11H12z" fill="#211d2c" opacity=".2"/><rect x="8" y="38" width="84" height="20" rx="9" fill="url(#metal)"/><path d="M29 82h42m-32 9h23" stroke="#fff8e7" stroke-opacity=".65" stroke-width="3" stroke-linecap="round"/>',
  lipstick: '<rect x="28" y="61" width="44" height="65" rx="7" fill="url(#body)"/><path d="M36 62V28q2-15 25-19l4 15v38z" fill="#c27086"/><path d="M39 29q9-10 24-12" stroke="#ffdbdc" opacity=".65" stroke-width="2"/><rect x="28" y="58" width="44" height="12" fill="url(#metal)"/>',
  tube: '<path d="M14 18h72L72 99H28z" fill="url(#body)"/><path d="M14 18h72l-2 7H16z" fill="#fff8e7" opacity=".55"/><rect x="31" y="98" width="38" height="26" rx="6" fill="url(#metal)"/><path d="M40 57h20m-17 8h14" stroke="#fff8e7" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>',
  bag: '<path d="M23 53h54l14 69H9z" fill="url(#body)"/><path d="M33 57v-9a17 17 0 0 1 34 0v9" stroke="url(#metal)" stroke-width="7" fill="none"/><path d="M16 113h68" stroke="#fff8e7" stroke-opacity=".45" stroke-width="2"/>',
  purse: '<path d="M11 59q0-10 10-10h58q10 0 10 10v53q0 11-11 11H22q-11 0-11-11z" fill="url(#body)"/><path d="M30 52V40a20 20 0 0 1 40 0v12" fill="none" stroke="url(#metal)" stroke-width="7"/><path d="m13 67 37 20 37-20" stroke="#fff8e7" stroke-opacity=".55" fill="none" stroke-width="2"/><rect x="44" y="78" width="12" height="11" rx="3" fill="url(#metal)"/>',
  gift: '<rect x="9" y="65" width="82" height="57" rx="8" fill="url(#body)"/><path d="M49 58c-38-4-35-40-11-26l12 19 11-19c24-14 26 22-11 26" stroke="url(#metal)" stroke-width="5" fill="none"/><rect x="6" y="55" width="88" height="17" rx="6" fill="url(#body)"/><path d="M46 55h9v67h-9z" fill="url(#metal)"/>',
  ring: '<ellipse cx="50" cy="87" rx="34" ry="33" fill="none" stroke="url(#metal)" stroke-width="12"/><path d="M30 45 38 30h25l8 15-21 20z" fill="url(#body)" stroke="#fff8e7" stroke-width="3"/><path d="m38 31 12 29 12-29m-31 14h39" fill="none" stroke="#fff8e7" stroke-opacity=".75" stroke-width="2"/>',
  shirt: '<path d="m36 28 14 9 14-9 23 11 10 26-20 9-7-12v60H30V62l-7 12-20-9 10-26z" fill="url(#body)"/><path d="M37 29q13 29 26 0M31 111h38" fill="none" stroke="#fff8e7" stroke-opacity=".55" stroke-width="3"/>',
  fabric: '<path d="M16 34h68l7 25-11 61H20L9 59Z" fill="url(#body)"/><path d="M15 50h70M20 65q30 13 60 0" stroke="#fff8e7" stroke-opacity=".6" fill="none" stroke-width="3"/>',
  notebook: '<rect x="16" y="28" width="68" height="98" rx="8" fill="url(#body)"/><path d="M24 29v95m14-65h30m-30 11h24m-24 11h29" stroke="#fff8e7" stroke-opacity=".66" fill="none" stroke-width="3" stroke-linecap="round"/>',
  apple: '<path d="M50 63c-26-17-44 4-33 30 4 12 13 27 24 26l9-3 10 3c11 1 20-14 24-26 11-26-7-47-34-30z" fill="url(#body)"/><path d="M49 63c-2-8-1-17 4-24" stroke="#614934" stroke-width="5" fill="none"/><path d="M52 53c-1-13 15-20 23-20-3 15-11 17-23 20z" fill="#87a88a"/>',
  spray: '<path d="M37 16h44v14H67l-4 16H37z" fill="url(#metal)"/><rect x="33" y="39" width="30" height="21" rx="4" fill="url(#body)"/><path d="M16 75q0-16 21-18h25q23 3 23 20v34q0 13-13 13H28q-12 0-12-12z" fill="url(#body)"/><path d="M32 87h36m-26 10h16" stroke="#fff8e7" stroke-opacity=".63" stroke-width="3" stroke-linecap="round"/>',
  box: '<path d="M12 49h76l-9 65q-1 7-10 7H31q-9 0-10-7z" fill="url(#body)"/><rect x="7" y="42" width="86" height="17" rx="6" fill="url(#metal)"/><path d="M26 67v34m49-34v34" stroke="#fff8e7" stroke-opacity=".5" stroke-width="3"/>',
  bear: '<g fill="url(#body)"><circle cx="25" cy="41" r="14"/><circle cx="75" cy="41" r="14"/><ellipse cx="50" cy="95" rx="29" ry="27"/><circle cx="50" cy="62" r="33"/></g><ellipse cx="50" cy="72" rx="15" ry="10" fill="#fff3dc"/><circle cx="38" cy="59" r="3" fill="#40303b"/><circle cx="62" cy="59" r="3" fill="#40303b"/><path d="m46 69 4 4 4-4z" fill="#40303b"/>',
  vase: '<path d="M35 46h30l-4 12v16q22 10 22 29 0 20-33 20t-33-20q0-19 22-29V58z" fill="url(#body)"/><path d="M34 46h32m-42 58q26 13 52 0" fill="none" stroke="url(#metal)" stroke-width="4" stroke-linecap="round"/><path d="M50 47c0-13-12-19-18-27m18 24c3-15 16-21 25-26" stroke="#9ba484" stroke-width="3" fill="none"/>',
};
const styles = {
  cosmetics: ['rose', 'lipstick', 'jar', 'tube'], skincare: ['lilac', 'jar', 'tube', 'bottle'], haircare: ['gold', 'bottle', 'spray', 'jar'],
  grocery: ['green', 'bag', 'apple', 'bottle'], jewellery: ['gold', 'ring', 'gift', 'ring'],
  'personal-care': ['lilac', 'bottle', 'tube', 'jar'], plastic: ['lilac', 'box', 'bottle', 'box'],
  household: ['green', 'spray', 'box', 'bottle'], general: ['gold', 'bag', 'bottle', 'gift'],
  'new-arrivals': ['lilac', 'gift', 'purse', 'lipstick'], 'best-sellers': ['green', 'bottle', 'bag', 'jar'],
  festival: ['gold', 'gift', 'vase', 'ring'], baby: ['gold', 'bear', 'bottle'], clothes: ['lilac', 'shirt', 'fabric'],
  gift: ['rose', 'gift', 'gift'], perfume: ['lilac', 'bottle', 'bottle'], school: ['green', 'notebook', 'notebook'],
  decor: ['gold', 'vase', 'gift'], toy: ['rose', 'bear', 'gift'], purse: ['rose', 'purse', 'purse'],
  lingerie: ['lilac', 'fabric', 'fabric'],
};

function artwork(key, layout) {
  const [palette, main, left, right] = styles[key];
  const [light, mid, shadow] = palettes[palette];
  const box = layout === 'wide' ? [720, 424] : [512, 512];
  const [width, height] = box;
  const set = layout === 'wide'
    ? [[151, 124, 1.55, -10, left], [442, 115, 1.55, 10, right], [260, 60, 2.04, 0, main]]
    : layout === 'mobile'
      ? [[68, 191, 1.35, -12, left], [318, 181, 1.38, 13, right], [153, 110, 2, 0, main]]
      : [[76, 181, 1.3, -12, left], [153, 86, 2.12, 0, main]];
  const arranged = set.filter(([, , , , shape]) => shape);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="body"><stop stop-color="${shadow}"/><stop offset=".36" stop-color="${light}"/><stop offset=".7" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
    <linearGradient id="metal" y2="1"><stop stop-color="#9e6948"/><stop offset=".42" stop-color="#fff1bc"/><stop offset=".75" stop-color="#dbab6d"/><stop offset="1" stop-color="#9e6948"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="${light}" stop-opacity=".55"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="${width / 2}" cy="${height * .46}" rx="${width * .44}" ry="${height * .46}" fill="url(#halo)"/>
  <circle cx="${width / 2}" cy="${height * .43}" r="${height * .34}" fill="none" stroke="${mid}" stroke-width="1.2" opacity=".52"/>
  <ellipse cx="${width / 2}" cy="${height * .82}" rx="${width * .35}" ry="${height * .095}" fill="url(#halo)" opacity=".75"/>
  <ellipse cx="${width / 2}" cy="${height * .79}" rx="${width * .30}" ry="${height * .032}" fill="${shadow}" opacity=".16"/>
  ${arranged.map(([x, y, size, angle, shape]) => `<g transform="translate(${x} ${y}) scale(${size}) rotate(${angle} 50 110)">${payload[shape]}</g>`).join('')}
  </svg>`;
}

for (const key of heroArt) {
  for (const [layout, size] of [['wide', 1120], ['tablet', 720], ['mobile', 512]]) {
    const svg = artwork(key, layout === 'tablet' ? 'wide' : layout);
    await sharp(Buffer.from(svg)).resize(size).webp({ quality: 84 }).toFile(fileURLToPath(new URL('hero-' + key + '-' + layout + '.webp', output)));
    if (layout === 'mobile') await writeFile(new URL('hero-' + key + '.svg', output), svg);
  }
}
for (const key of new Set(Object.values(categoryArt))) {
  const svg = artwork(key, 'category');
  await writeFile(new URL('category-' + key + '.svg', output), svg);
  await sharp(Buffer.from(svg)).resize(256).webp({ quality: 84 }).toFile(fileURLToPath(new URL('category-' + key + '.webp', output)));
}
