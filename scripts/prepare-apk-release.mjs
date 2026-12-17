import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants, createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_ID, APP_NAME, APP_VERSION, APP_VERSION_CODE } from '../src/services/runtime.js';

const frontendDir = fileURLToPath(new URL('../', import.meta.url));
const publicDir = path.join(frontendDir, 'public');
const defaultApk = path.join(frontendDir, 'android/app/build/outputs/apk/release/app-release.apk');
const metaPath = path.join(publicDir, 'app-release.json');
const args = process.argv.slice(2);
const apk = args.find(arg => arg.startsWith('--apk='))?.slice(6) || defaultApk;
const externalUrl = args.find(arg => arg.startsWith('--url='))?.slice(6);

if (!existsSync(apk)) throw new Error('Build the signed release APK first or provide it using --apk=.');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk) throw new Error('Set ANDROID_HOME to verify the APK with Android Build Tools 34.0.0.');
const buildTools = path.join(sdk, 'build-tools', '34.0.0');
const suffix = process.platform === 'win32' ? '.exe' : '';
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java' + suffix) : 'java';
const certificate = execFileSync(java, [
  '-jar', path.join(buildTools, 'lib', 'apksigner.jar'), 'verify', '--print-certs', apk,
], { encoding: 'utf8' });
if (/CN=Android Debug\b/i.test(certificate)) throw new Error('A debug-signed APK cannot be published.');
const badging = execFileSync(path.join(buildTools, 'aapt' + suffix), ['dump', 'badging', apk], { encoding: 'utf8' });
const release = badging.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
const minSdk = badging.match(/^sdkVersion:'(\d+)'/m)?.[1];
if (!release || release[1] !== APP_ID || Number(release[2]) !== APP_VERSION_CODE || release[3] !== APP_VERSION) {
  throw new Error('The signed APK package and version must match runtime.js.');
}
if (!minSdk) throw new Error('The APK minimum Android SDK could not be read.');

async function fileDigest(stream) {
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const buffer of stream) {
    hash.update(buffer);
    bytes += buffer.length;
  }
  return { sha256: hash.digest('hex'), bytes };
}

const { bytes: fileSizeBytes, sha256 } = await fileDigest(createReadStream(apk));
let downloadUrl;
if (externalUrl) {
  const url = new URL(externalUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || !url.pathname.endsWith('.apk')) {
    throw new Error('Use an unauthenticated HTTPS URL for the release APK.');
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  const type = response.headers.get('content-type')?.split(';')[0];
  if (!response.ok || !response.body || new URL(response.url).protocol !== 'https:' ||
      !['application/vnd.android.package-archive', 'application/octet-stream'].includes(type) ||
      !/^attachment(?:;|$)/i.test(response.headers.get('content-disposition') || '')) {
    throw new Error('The external host must serve the APK as a downloadable attachment.');
  }
  const remote = await fileDigest(response.body);
  if (remote.bytes !== fileSizeBytes || remote.sha256 !== sha256) throw new Error('The hosted APK differs from the signed build.');
  downloadUrl = url.href;
} else {
  if (fileSizeBytes > 25 * 1024 * 1024) throw new Error('The APK exceeds the Pages limit. Upload it to a public release and pass its --url=.');
  const filename = `surya-general-store-v${APP_VERSION}.apk`;
  const destination = path.join(publicDir, 'downloads', filename);
  await mkdir(path.dirname(destination), { recursive: true });
  if (existsSync(destination)) {
    const previous = await fileDigest(createReadStream(destination));
    if (previous.sha256 !== sha256) throw new Error('This release filename already exists with different content. Bump the version for a new release.');
  } else {
    await copyFile(apk, destination, constants.COPYFILE_EXCL);
  }
  downloadUrl = '/downloads/' + filename;
}

const currentMeta = JSON.parse(await readFile(metaPath, 'utf8'));
const fileSize = `${(fileSizeBytes / (1024 * 1024)).toFixed(2)} MiB`;
const nextMeta = {
  ...currentMeta,
  appId: APP_ID,
  appName: APP_NAME,
  versionName: APP_VERSION,
  versionCode: APP_VERSION_CODE,
  downloadUrl,
  releasePage: '/download-app',
  releaseDate: new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date()),
  fileSize,
  fileSizeBytes,
  minAndroid: minSdk === '22' ? 'Android 5.1 (API 22)+' : `Android API ${minSdk}+`,
  sha256,
};
await writeFile(metaPath, JSON.stringify(nextMeta, null, 2) + '\n', 'utf8');
console.log(`Verified v${APP_VERSION} (${APP_VERSION_CODE}), ${fileSize}, SHA-256 ${sha256}`);
console.log(downloadUrl);
