import { activeProductVariants, defaultSelectableVariantKey, effectiveStockVariant, hasGroupedSizes, hasSeparateBaseSize, isPhotoVariantProduct, isWholeUnit, productActiveSellingUnits, requiresVariantSelection } from '../../Shared/pricing.mjs';
import { resolveBackendUrl } from '../services/runtime.js';

export const phrase = (locale, english, hindi) => (locale === 'hi' ? hindi : english);

export const localName = (row, locale) => (locale === 'hi' && row.nameHi ? row.nameHi : row.name);

export const wholeUnit = unit => isWholeUnit(unit);

export const minimum = unit => (wholeUnit(unit) ? 1 : 0.001);

const unitNames = {
  piece: 'पीस',
  sachet: 'सैशे',
  mala: 'माला',
  strip: 'स्ट्रिप',
  packet: 'पैकेट',
  pair: 'जोड़ी',
  dozen: 'दर्जन',
  box: 'डिब्बा',
  carton: 'कार्टन',
  bundle: 'बंडल',
  bottle: 'बोतल',
  gram: 'ग्राम',
  kilogram: 'किलोग्राम',
  millilitre: 'मिलीलीटर',
  litre: 'लीटर',
};

export const displayUnit = (unit, locale) => (locale === 'hi' ? unitNames[String(unit).toLowerCase()] || unit : unit);

export function effectiveUnitPolicy(product, settings) {
  const store = settings?.unitPricing || {};
  const overrides = product?.unitSettings || {};
  return {
    multiUnitSelling: store.multiUnitSelling !== false,
    autoPackConversion: store.autoPackConversion !== false,
    autoQuantityOffers: store.autoQuantityOffers !== false,
    showPackSavings: overrides.showPackSavings ?? store.showPackSavings ?? true,
    showOfferSuggestions: overrides.showOfferSuggestions ?? store.showOfferSuggestions ?? true,
    customerUnitSelection: overrides.customerUnitSelection ?? store.customerUnitSelection ?? true,
  };
}

export function activeSellingUnits(product, policy, variantKey = '') {
  return productActiveSellingUnits(product, variantKey, policy);
}

export function availableForUnit(product, variant = '', sellUnitKey = '') {
  const unit = sellUnitKey ? activeSellingUnits(product, {}, variant).find(row => row.key === sellUnitKey) : null;
  if (sellUnitKey && !unit) return 0;
  const vk = effectiveStockVariant(product, variant) || 'base';
  let baseAvailable = product?.stock?.[vk] || 0;
  const useTotalVariantFallback = !variant && !requiresVariantSelection(product) && !hasSeparateBaseSize(product)
    && baseAvailable <= 0 && (product?.available || 0) > 0;
  if (useTotalVariantFallback && !product?.sealedPackTracking) {
    baseAvailable = product.available;
  }
  if (product?.sealedPackTracking) {
    if (useTotalVariantFallback) {
      const keys = activeProductVariants(product).map(v => v.key);
      if (sellUnitKey) return keys.reduce((s, k) => s + (product.packStock?.[k]?.packs?.[sellUnitKey] || 0), 0) * 1000;
      return keys.reduce((s, k) => s + (product.packStock?.[k]?.loose || 0), 0);
    }
    const packInfo = product.packStock?.[vk];
    if (sellUnitKey) return (packInfo?.packs?.[sellUnitKey] || 0) * 1000;
    return packInfo?.loose || 0;
  }
  if (!sellUnitKey) return baseAvailable;
  if (!unit.conversion) return 0;
  return wholeUnit(unit.name)
    ? Math.floor(baseAvailable / unit.conversion) * 1000
    : Math.floor((baseAvailable * 1000) / unit.conversion);
}

export function catalogueVariant(product) {
  const variants = activeProductVariants(product);
  const sizes = variants.filter(variant => !variant.color);
  const hasSizes = sizes.length > 0;
  if (hasGroupedSizes(product) && requiresVariantSelection(product)) return { key: '', hasSizes };
  const autoVariantKey = defaultSelectableVariantKey(product, availableForUnit);
  if (autoVariantKey) {
    return { key: autoVariantKey, hasSizes };
  }
  if (!requiresVariantSelection(product)) {
    if (availableForUnit(product, '') > 0 || product?.price !== undefined) {
      return { key: '', hasSizes };
    }
  }
  if (isPhotoVariantProduct(product) || (variants.length > 0 && !product.stock?.base)) {
    const def = variants.find(v => v.isDefault && availableForUnit(product, v.key) > 0)
      || variants.find(v => availableForUnit(product, v.key) > 0)
      || variants[0];
    return { key: def?.key || '', hasSizes };
  }
  if (availableForUnit(product) > 0) return { key: '', hasSizes };
  const available = (hasSizes ? sizes : variants).find(variant => availableForUnit(product, variant.key) > 0);
  return { key: available?.key || sizes[0]?.key || '', hasSizes };
}

export function cataloguePhotos(images = []) {
  const deduped = [...new Set((images || []).filter(Boolean))];
  const photos = deduped.filter(src => src.startsWith('/uploads/'));
  return photos.length ? photos : deduped;
}

export function buildProductGallerySlides(product, fallbackImage = '', selectedVariantKey = '') {
  const parentPhotos = cataloguePhotos(product?.images?.length ? product.images : (fallbackImage ? [fallbackImage] : []));
  const active = activeProductVariants(product);
  if (isPhotoVariantProduct(product)) {
    const assigned = new Set();
    const variantSlides = [];
    for (const v of active) {
      const uniqueImgs = [...new Set((v.images || []).filter(Boolean))];
      for (const src of uniqueImgs) {
        assigned.add(src);
        variantSlides.push({
          key: `${v.key}::${src}`,
          src,
          variantKey: v.key,
          variantName: v.name,
          outOfStock: availableForUnit(product, v.key) <= 0,
        });
      }
    }
    const rawParent = (product?.images || []).filter(src => src && !assigned.has(src));
    const coverSlides = [...new Set(rawParent)].map(src => ({
      key: `cover::${src}`,
      src,
      variantKey: '',
      variantName: '',
      outOfStock: false,
    }));
    const slides = [...coverSlides, ...variantSlides];
    if (slides.length) return slides;
  }
  const activeVar = active.find(v => v.key === selectedVariantKey);
  const varImgs = [...new Set((activeVar?.images || []).filter(Boolean))];
  const combined = [...new Set([...varImgs, ...parentPhotos])];
  const finalList = combined.length ? combined : (fallbackImage ? [fallbackImage] : []);
  return finalList.map(src => ({
    key: src,
    src,
    variantKey: '',
    variantName: '',
    outOfStock: false,
  }));
}

const displayUploadPattern = /^(\/uploads\/[a-f0-9-]{36})-display\.webp$/;

export function photoVariant(src, width = 480) {
  const match = typeof src === 'string' && src.match(displayUploadPattern);
  if (!match) return resolveBackendUrl(src);
  const suffix = width <= 320 ? '-320.webp' : width <= 480 ? '-small.webp' : width <= 800 ? '-800.webp' : '-display.webp';
  return resolveBackendUrl(`${match[1]}${suffix}`);
}

export function photoSrcSet(src) {
  const match = typeof src === 'string' && src.match(displayUploadPattern);
  if (!match) return undefined;
  const base = resolveBackendUrl(match[1]);
  return `${base}-320.webp 320w, ${base}-small.webp 480w, ${base}-800.webp 800w, ${base}-display.webp 1000w`;
}
