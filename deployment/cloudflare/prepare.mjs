import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';

const output = new URL('../../dist/', import.meta.url);
const configuredOrigin = process.env.PAGES_RENDER_ORIGIN?.trim();
let renderOrigin = '';
if (configuredOrigin) {
  const url = new URL(configuredOrigin);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.onrender.com') ||
    ![url.origin, url.origin + '/'].includes(configuredOrigin) || url.port) {
    throw new Error('PAGES_RENDER_ORIGIN must be an HTTPS Render origin.');
  }
  renderOrigin = url.origin;
}

async function refreshSitemap() {
  if (!renderOrigin) return;
  const pageSize = 100;
  const ids = new Set();
  const signal = AbortSignal.timeout(15000);
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const url = new URL('/api/v1/catalog/products', renderOrigin);
    url.search = new URLSearchParams({ sort: 'name', limit: pageSize, page });
    const response = await fetch(url, { signal, redirect: 'error', headers: { 'X-Store-Portal': 'customer' } });
    if (response.status === 401 || response.status === 403) {
      ids.clear();
      break;
    }
    if (!response.ok) throw new Error('Public catalogue unavailable');
    const result = await response.json();
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total) || result.total < 0) {
      throw new Error('Invalid public catalogue response');
    }
    for (const item of result.items) {
      if (/^[a-f0-9]{24}$/.test(item._id) && item.name?.trim()) ids.add(item._id);
    }
    if (page === 1) pages = Math.min(200, Math.ceil(result.total / pageSize));
  }
  const paths = ['/', ...Array.from(ids, id => '/products/' + id)];
  const urls = paths.map(path => '  <url><loc>https://surya-store.pages.dev' + path + '</loc></url>').join('\n');
  await writeFile(new URL('sitemap.xml', output), '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n');
}

const worker = await readFile(new URL('_worker.js', import.meta.url), 'utf8');
const marker = "const buildRenderOrigin = '';";
if (!worker.includes(marker)) throw new Error('The Pages Worker is missing its build origin marker.');
const missingAsset = '<!doctype html><html lang="en"><title>File not found</title><p>File not found.</p></html>\n';
const headers = await readFile(new URL('_headers', import.meta.url), 'utf8');
const release = JSON.parse(await readFile(new URL('app-release.json', output), 'utf8'));
const apkPath = release.downloadUrl;
let releaseHeaders = '';
if (/^\/downloads\/[a-zA-Z0-9.-]+\.apk$/.test(apkPath)) {
  const file = await stat(new URL(apkPath.slice(1), output));
  if (!file.isFile() || file.size !== release.fileSizeBytes) throw new Error('The built APK does not match its release metadata.');
  releaseHeaders = `
${apkPath}
  Access-Control-Allow-Origin: *
  Access-Control-Expose-Headers: X-APK-Size
  Content-Disposition: attachment; filename="Surya-General-Store.apk"
  Content-Type: application/vnd.android.package-archive
  Cache-Control: public, max-age=86400
  X-APK-Size: ${file.size}
`;
}
await mkdir(new URL('downloads/', output), { recursive: true });
await Promise.all([
  refreshSitemap().catch(() => console.warn('Public catalogue unavailable. Using the bundled sitemap snapshot.')),
  writeFile(new URL('_worker.js', output), worker.replace(marker, `const buildRenderOrigin = ${JSON.stringify(renderOrigin)};`)),
  copyFile(new URL('_routes.json', import.meta.url), new URL('_routes.json', output)),
  writeFile(new URL('_headers', output), headers.trimEnd() + '\n' + releaseHeaders),
  ...['assets', 'media', 'startup', 'downloads'].map(dir =>
    writeFile(new URL(dir + '/404.html', output), missingAsset)),
]);
