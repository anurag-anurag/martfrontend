import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const frontend = new URL('../', import.meta.url);
const dist = new URL('dist-android-admin/', frontend);
const android = new URL('android-admin/app/src/main/', frontend);
const at = (path, base = android) => fileURLToPath(new URL(path, base));
const source = at('public/media/surya-icon-512.png', frontend);
const plum = '#32233e';
const mark = await sharp(source).resize(260, 260).png().toBuffer();
const shield = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="105" height="105" viewBox="0 0 105 105"><circle cx="52.5" cy="52.5" r="49" fill="#efd4a5"/><path d="M52 23l24 9v19c0 14-10 24-24 32-14-8-23-18-23-32V32z" fill="#32233e"/><path d="m42 53 7 7 14-15" fill="none" stroke="#efd4a5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>');
const icon = await sharp({ create: { width: 512, height: 512, channels: 4, background: plum } })
  .composite([{ input: mark, left: 126, top: 110 }, { input: shield, left: 317, top: 302 }]).png().toBuffer();
await mkdir(at('media/', dist), { recursive: true });
await writeFile(at('media/admin-app-icon.png', dist), icon);
await rename(at('admin-android.html', dist), at('index.html', dist));

for (const [density, iconSize, foregroundSize] of [['mdpi',48,108],['hdpi',72,162],['xhdpi',96,216],['xxhdpi',144,324],['xxxhdpi',192,432]]) {
  const folder = `res/mipmap-${density}/`;
  await mkdir(at(folder), { recursive: true });
  await Promise.all([
    sharp(icon).resize(iconSize).toFile(at(folder + 'ic_launcher.png')),
    sharp(icon).resize(iconSize).toFile(at(folder + 'ic_launcher_round.png')),
    sharp(icon).resize(Math.round(foregroundSize * .64)).resize(foregroundSize, foregroundSize, { fit: 'contain', background: plum }).toFile(at(folder + 'ic_launcher_foreground.png')),
  ]);
}
for (const folder of ['drawable','drawable-night']) {
  await mkdir(at(`res/${folder}/`), { recursive: true });
  const logo = await sharp(icon).resize(150).png().toBuffer();
  await sharp({ create: { width: 600, height: 900, channels: 4, background: plum } })
    .composite([{ input: logo, gravity: 'center' }]).png().toFile(at(`res/${folder}/splash.png`));
}
await writeFile(at('res/drawable/ic_launcher_background.xml'), `<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="${plum}"/></shape>`);
// Replace only the generated WebView assets so release builds cannot include stale chunks.
await rm(at('assets/public/'), { recursive: true, force: true });
await mkdir(at('assets/public/'), { recursive: true });
await cp(at('', dist), at('assets/public/'), { recursive: true });
await writeFile(at('assets/capacitor.config.json'), await readFile(at('capacitor-admin.config.json', frontend)));
await Promise.all(['cordova.js', 'cordova_plugins.js'].map(name => writeFile(at('assets/public/' + name), '')));
