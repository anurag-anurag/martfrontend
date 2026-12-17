const heicPattern = /\.(?:heic|heif)$/i;
const heicMime = /^image\/hei[cf]$/i;

export async function preparePhotoUpload(file) {
  if (!file) return file;
  const isHeic = heicMime.test(file.type || '') || heicPattern.test(file.name || '');
  if (!isHeic || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.93));
    if (!blob) return file;
    const name = (file.name || 'photo').replace(/\.(?:heic|heif)$/i, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  }
}
