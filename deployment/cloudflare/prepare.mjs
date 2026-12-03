import { copyFile } from 'node:fs/promises';

const output = new URL('../../dist/', import.meta.url);

await Promise.all(['_worker.js', '_routes.json', '_headers'].map(filename =>
  copyFile(new URL(filename, import.meta.url), new URL(filename, output))
));
