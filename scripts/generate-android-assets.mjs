import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const frontendDir = fileURLToPath(new URL('../', import.meta.url));
const rootDir = path.resolve(frontendDir, '..');
const sourceIconPath = path.join(frontendDir, 'public', 'media', 'surya-icon-512.png');
const resDir = path.join(frontendDir, 'android', 'app', 'src', 'main', 'res');

async function loadSharp() {
  const candidates = [
    path.join(frontendDir, 'node_modules', 'sharp', 'lib', 'index.js'),
    path.join(rootDir, 'node_modules', 'sharp', 'lib', 'index.js'),
    path.join(rootDir, 'Backend', 'node_modules', 'sharp', 'lib', 'index.js'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      const mod = await import(pathToFileURL(candidate).href);
      return mod.default || mod;
    }
  }
  const mod = await import('sharp');
  return mod.default || mod;
}

const MIPMAP_DENSITIES = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
];

const SPLASH_DENSITIES = [
  ['drawable', 480, 320],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
];

const LIGHT_BG = { r: 255, g: 248, b: 231, alpha: 1 };
const DARK_BG = { r: 17, g: 19, b: 21, alpha: 1 };

async function makeLauncherIcons(sharp, source) {
  for (const [density, legacySize, adaptiveSize] of MIPMAP_DENSITIES) {
    const dir = path.join(resDir, `mipmap-${density}`);
    await mkdir(dir, { recursive: true });

    const padLegacy = Math.round(legacySize * 0.72);
    const legacyBuffer = await sharp(source)
      .resize(padLegacy, padLegacy, { fit: 'contain', background: LIGHT_BG })
      .png()
      .toBuffer();

    await sharp({
      create: { width: legacySize, height: legacySize, channels: 4, background: LIGHT_BG },
    })
      .composite([{ input: legacyBuffer, gravity: 'center' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher.png'));

    const roundMask = Buffer.from(
      `<svg width="${legacySize}" height="${legacySize}"><circle cx="${legacySize / 2}" cy="${legacySize / 2}" r="${legacySize / 2}" fill="#fff"/></svg>`,
    );
    await sharp({
      create: { width: legacySize, height: legacySize, channels: 4, background: LIGHT_BG },
    })
      .composite([
        { input: legacyBuffer, gravity: 'center' },
        { input: roundMask, blend: 'dest-in' },
      ])
      .png()
      .toFile(path.join(dir, 'ic_launcher_round.png'));

    const foregroundIconSize = Math.round(adaptiveSize * 0.56);
    const fgInner = await sharp(source)
      .resize(foregroundIconSize, foregroundIconSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    await sharp({
      create: { width: adaptiveSize, height: adaptiveSize, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: fgInner, gravity: 'center' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }
}

async function makeSplashScreens(sharp, source) {
  for (const [folder, width, height] of SPLASH_DENSITIES) {
    const logoSize = Math.round(Math.min(width, height) * 0.28);
    const resizedLogo = await sharp(source)
      .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    const lightDir = path.join(resDir, folder);
    await mkdir(lightDir, { recursive: true });
    await sharp({
      create: { width, height, channels: 4, background: LIGHT_BG },
    })
      .composite([{ input: resizedLogo, gravity: 'center' }])
      .png()
      .toFile(path.join(lightDir, 'splash.png'));

    const nightFolder = folder === 'drawable' ? 'drawable-night' : folder.replace(/-([a-z]+dpi)$/, '-night-$1');
    const nightDir = path.join(resDir, nightFolder);
    await mkdir(nightDir, { recursive: true });
    await sharp({
      create: { width, height, channels: 4, background: DARK_BG },
    })
      .composite([{ input: resizedLogo, gravity: 'center' }])
      .png()
      .toFile(path.join(nightDir, 'splash.png'));
  }
}

if (!existsSync(sourceIconPath)) {
  throw new Error(`Missing Surya icon at ${sourceIconPath}`);
}
if (!existsSync(resDir)) {
  throw new Error(`Android project resources directory not found at ${resDir}. Run npx cap add android first.`);
}

const sharp = await loadSharp();
await makeLauncherIcons(sharp, sourceIconPath);
await makeSplashScreens(sharp, sourceIconPath);

await writeFile(
  path.join(resDir, 'values', 'colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#1A5C3A</color>
    <color name="colorPrimaryDark">#111315</color>
    <color name="colorAccent">#F5C76A</color>
</resources>
`,
  'utf8',
);

console.log('Generated Android launcher icons, adaptive foregrounds, and light/dark splash screens.');
