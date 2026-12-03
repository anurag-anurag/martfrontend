import { copyFile, readFile, writeFile } from 'node:fs/promises';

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

const worker = await readFile(new URL('_worker.js', import.meta.url), 'utf8');
const marker = "const buildRenderOrigin = '';";
if (!worker.includes(marker)) throw new Error('The Pages Worker is missing its build origin marker.');
const missingAsset = '<!doctype html><html lang="en"><title>File not found</title><p>File not found.</p></html>\n';
await Promise.all([
  writeFile(new URL('_worker.js', output), worker.replace(marker, `const buildRenderOrigin = ${JSON.stringify(renderOrigin)};`)),
  ...['_routes.json', '_headers'].map(filename =>
    copyFile(new URL(filename, import.meta.url), new URL(filename, output))),
  ...['assets', 'media', 'startup'].map(dir =>
    writeFile(new URL(dir + '/404.html', output), missingAsset)),
]);
