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
