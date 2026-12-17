import { APP_ID, APP_VERSION_CODE, getStoreWebOrigin, isCapacitorApp } from './runtime.js';

export async function fetchAppRelease(signal) {
  const origin = isCapacitorApp() ? getStoreWebOrigin() : window.location.origin;
  const response = await fetch(new URL('/app-release.json', origin), { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Could not load the Android release.');

  const release = await response.json();
  if (release?.appId !== APP_ID || !Number.isSafeInteger(release.versionCode) ||
      release.versionCode < 1 || typeof release.versionName !== 'string' || !release.versionName ||
      !Array.isArray(release.changelog)) {
    throw new Error('Invalid Android release metadata.');
  }
  if (!release.downloadUrl) return { ...release, downloadUrl: '', updateAvailable: false };

  const url = new URL(release.downloadUrl, origin);
  const sameOrigin = url.origin === origin;
  if ((url.protocol !== 'https:' && !(sameOrigin && url.protocol === 'http:')) ||
      url.username || url.password || url.hash || !url.pathname.endsWith('.apk') ||
      !Number.isSafeInteger(release.fileSizeBytes) || release.fileSizeBytes < 1 ||
      !/^[a-f\d]{64}$/i.test(release.sha256)) {
    throw new Error('Invalid Android download metadata.');
  }

  if (sameOrigin) {
    const file = await fetch(url, { method: 'HEAD', cache: 'no-store', signal });
    const type = file.headers.get('content-type')?.split(';')[0];
    const size = file.headers.get('x-apk-size') ?? file.headers.get('content-length');
    if (!file.ok || !['application/vnd.android.package-archive', 'application/octet-stream'].includes(type) ||
        Number(size) !== release.fileSizeBytes) {
      throw new Error('The Android download could not be verified.');
    }
  }

  return {
    ...release,
    downloadUrl: url.href,
    fileSize: `${(release.fileSizeBytes / 1048576).toFixed(2)} MiB`,
    updateAvailable: release.versionCode > APP_VERSION_CODE,
  };
}
