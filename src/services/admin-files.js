import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { fetchStaffFile } from './admin-native.js';

export async function shareStaffFile(path, preferredName) {
  const response = await fetchStaffFile(path);
  if (!response.ok) throw new Error('The file is unavailable. Sign in and try again.');
  const mime = response.headers.get('content-type')?.split(';')[0];
  const disposition = response.headers.get('Content-Disposition')?.match(/filename="([^"/\\]+)"/i)?.[1];
  return shareAdminBlob(await response.blob(), preferredName || disposition, mime);
}

export async function shareAdminBlob(blob, preferredName, mime = blob.type) {
  const extension = { 'application/pdf': 'pdf', 'text/csv': 'csv', 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[mime];
  if (!extension) throw new Error('Unsupported file type.');
  const name = (preferredName || `Surya-document.${extension}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const cachePath = `${crypto.randomUUID()}/${name}`;
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const file = await Filesystem.writeFile({ path: cachePath, directory: Directory.Cache, data, recursive: true });
  await Share.share({ files: [file.uri], title: name });
}
