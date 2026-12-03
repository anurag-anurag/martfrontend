import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const archiveDir = fileURLToPath(new URL('../../.qa/cloudflare/', import.meta.url));
const archive = join(archiveDir, 'surya-store.zip');
const files = await readdir(dist, { recursive:true, withFileTypes:true });
const expected = files.filter(entry => entry.isFile()).map(entry =>
  relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/')
);
const index = await readFile(join(dist, 'index.html'), 'utf8');
const headers = await readFile(join(dist, '_headers'), 'utf8');
for (const inline of index.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  const integrity = createHash('sha256').update(inline[1]).digest('base64');
  if (!headers.includes(`'sha256-${integrity}'`)) throw new Error('An inline startup script is missing its Pages CSP hash.');
}
const resources = [...index.matchAll(/(?:src|href)="\/((?:assets|media|startup)\/[^"?#]+)"/g)].map(match => match[1]);
const required = [
  'index.html', '_worker.js', '_routes.json', '_headers', 'assets/404.html',
  'media/404.html', 'startup/404.html', ...resources,
];
if (files.some(entry => entry.isSymbolicLink()) || !resources.some(name => name.endsWith('.js')) ||
  !resources.some(name => name.endsWith('.css')) || required.some(name => !expected.includes(name)) ||
  expected.some(name => /(^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|node_modules\/|uploads\/)/i.test(name))) {
  throw new Error('Pages output is incomplete or contains files outside the public deployment.');
}

await mkdir(archiveDir, { recursive:true });
await rm(archive, { force:true });
const windows = process.platform === 'win32';
if (windows) execFileSync('tar.exe', ['-a', '-cf', archive, ...expected], { cwd:dist });
else execFileSync('zip', ['-q', archive, ...expected], { cwd:dist });
const archiveFiles = execFileSync(windows ? 'tar.exe' : 'unzip', windows ? ['-tf', archive] : ['-Z1', archive],
  { encoding:'utf8' }).trim().split(/\r?\n/);
if (archiveFiles.length !== expected.length || archiveFiles.some(name => !expected.includes(name))) {
  throw new Error('ZIP entries must match the complete build and use slash-separated web paths.');
}
console.log(`Verified ${archiveFiles.length} Pages files in ${archive}`);
