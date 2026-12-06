export const phrase = (locale,english,hindi) => locale === 'hi' ? hindi : english;

export const localName = (row,locale) => locale === 'hi' && row.nameHi ? row.nameHi : row.name;

export const wholeUnit = unit => ['piece','packet','box','dozen'].includes(unit);

export const minimum = unit => wholeUnit(unit) ? 1 : .001;

const unitNames = { piece:'पीस',packet:'पैकेट',kilogram:'किलोग्राम',gram:'ग्राम',litre:'लीटर',millilitre:'मिलीलीटर',box:'डिब्बा',dozen:'दर्जन' };

export const displayUnit = (unit,locale) => locale === 'hi' ? unitNames[unit] : unit;

export function cataloguePhotos(images=[]) {
  const photos=images.filter(src=>src.startsWith('/uploads/'));
  return photos.length?photos:images;
}

export function smallPhoto(src) {
  return /^\/uploads\/[a-f0-9-]{36}-display\.webp$/.test(src) ? src.replace('-display.webp', '-small.webp') : null;
}

export function retryDisplayPhoto(img, src) {
  const responsive = img.hasAttribute('srcset');
  if (responsive ? img.currentSrc === img.src : img.getAttribute('src') === src) return false;
  img.removeAttribute('srcset');
  img.src = src;
  return true;
}
