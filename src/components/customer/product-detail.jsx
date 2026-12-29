import { activeProductVariants, defaultSelectableVariantKey, effectiveStockVariant, hasGroupedSizes, hasMultiAttributes, hasSeparateBaseSize, isPhotoVariantProduct, isSharedShadeProduct, offerHint, priceLine, productForRemainingCart, requiresVariantSelection, variantTypeLabel, variantTypeSlug } from '../../../Shared/pricing.mjs';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Heart, ListPlus, Minus, Play, Plus, ShoppingBag, Sparkles, Volume2 } from 'lucide-react';
import { imageFor, milli, price, qty } from '../../services/api.js';
import { Dialog } from '../ui/index.jsx';
import { AppHeartIcon, AppShareIcon } from './app-icons.jsx';
import { shareContent } from '../../services/platform.js';
import { message, useKiosk } from '../../store/kiosk.js';
import { MediaAction } from './media-action.jsx';
import { OfferBadge, RetailPrice } from './retail-price.jsx';
import { setSiaProduct, useSia } from '../../store/sia.js';
import { ImageCarousel } from './image-carousel.jsx';
import { ProductVideo, useProductVideos } from './product-video.jsx';
import { SiaAvatar } from './sia-avatar.jsx';
import { animateSharedImageOpen, MOTION_SPRINGS } from '../../animations/motion-presets.js';
import { flyToBag } from '../../animations/gsap-store.js';
import { useAppMotion } from './app-motion.jsx';
import { activeSellingUnits, availableForUnit, buildProductGallerySlides, catalogueVariant, displayUnit, effectiveUnitPolicy, localName, minimum, photoVariant, phrase, wholeUnit } from '../../utils/kiosk.js';
import { renderShadeProductImage } from '../../utils/shade-image.js';

const dismissedVideos = new Set();
const layoutSpring = { type: 'spring', duration: .34, bounce: 0 };
const videoOpening = command => command === 'open' || command === 'play';
const packMeasurement = /^(\d+(?:[.,]\d+)?)\s*(ml|l|g|kg|pcs)$/i;
const barePackQuantity = /^\d+(?:[.,]\d+)?$/;
const canonicalPackUnit = unit => unit.toLowerCase() === 'l' ? 'L' : unit.toLowerCase();

function detailPackSizes(product, variants, standardLabel) {
  const baseSize = product.netQuantity && product.netUnit ? `${product.netQuantity} ${product.netUnit}` : '';
  const explicitUnits = new Set(product.netUnit ? [canonicalPackUnit(product.netUnit)] : []);
  const sizes = variants.map(({ key, name }) => {
    const label = name.trim();
    const measurement = label.match(packMeasurement);
    if (!measurement) return { key, label };
    const unit = canonicalPackUnit(measurement[2]);
    explicitUnits.add(unit);
    return { key, label: `${measurement[1]} ${unit}` };
  });
  const [unit] = explicitUnits;
  const base = product.stock?.base > 0 || !requiresVariantSelection(product) ? [{ key: '', label: baseSize || standardLabel }] : [];
  return [...base, ...sizes.map(size => explicitUnits.size === 1 && barePackQuantity.test(size.label)
    ? { ...size, label: `${size.label} ${unit}` }
    : size)];
}

function DetailOption({ label, amount, active, disabled, onClick }) {
  return (
    <button className="detail-size-choice" type="button" aria-pressed={active} disabled={disabled} onClick={onClick}>
      <strong>{label}</strong>
      {amount && <span className="detail-option-price">{amount}</span>}
      {active && <Check className="detail-option-check" size={14} strokeWidth={2.5} aria-hidden="true" />}
    </button>
  );
}

export function ProductDetail({ product, categories, settings, locale, shopping, profile, toggle, addToList, onAdd, onOpenBag, onView, onSpeak, onOpen, onClose, relatedProducts = [], quality, compact = false, sharedRect = null }) {
  const { profile: motionProfile, haptic } = useAppMotion();
  const mediaColumnRef = useRef(null);
  const variantSectionRef = useRef(null);
  const [selectionError, setSelectionError] = useState('');
  const policy = settings.experience;
  const animation = policy.animations && quality?.resolved !== "disabled";
  const reducedMotion = useReducedMotion();
  const layoutMotion = animation && policy.animationIntensity > 0 && !reducedMotion;
  const layout = layoutMotion ? 'position' : false;
  const unitPolicy = effectiveUnitPolicy(product, settings);
  const t = (a, b) => phrase(locale, a, b);
  const activeVariants = activeProductVariants(product);
  const typeSlug = variantTypeSlug(product);
  const typeLabel = variantTypeLabel(product, locale);
  const sharedShade = isSharedShadeProduct(product);
  const photoMode = isPhotoVariantProduct(product);
  const mustChooseVariant = requiresVariantSelection(product);
  const groupedSizes = hasGroupedSizes(product);
  const separateBaseSize = hasSeparateBaseSize(product);
  const useShadeSwatches = !photoMode && (sharedShade || typeSlug === 'shade' || (activeVariants.length > 0 && activeVariants.some(v => v.color)));
  const usePackSizes = !photoMode && !useShadeSwatches && activeVariants.length > 0;
  const shadeVariants = useShadeSwatches ? activeVariants : [];
  const sizeVariants = usePackSizes ? activeVariants : [];
  const packSizes = !groupedSizes && sizeVariants.length ? detailPackSizes(product, sizeVariants, t('Standard', 'सामान्य')) : [];
  const singleSize = !packSizes.length && product.netQuantity && product.netUnit ? `${product.netQuantity} ${product.netUnit}` : '';
  const packHeading = t('Pack size', 'पैक का साइज़');
  const unitHeading = t('Buy by', 'खरीद की इकाई');
  const videoRequest = useSia(state => state.videoRequest?.id === product._id ? state.videoRequest : null);
  const singlePurchasable = activeVariants.length === 1 ? activeVariants[0] : null;
  const fallbackPhoto = imageFor(product, categories);
  const initialSlides = buildProductGallerySlides(product, fallbackPhoto);
  const initialVariantKey = (() => {
    if (groupedSizes) return '';
    if (separateBaseSize && !mustChooseVariant) return '';
    const autoKey = defaultSelectableVariantKey(product, availableForUnit);
    if (photoMode) {
      if (autoKey && initialSlides.some(s => s.variantKey === autoKey)) return autoKey;
      if (initialSlides[0]?.variantKey === '') return '';
      if (mustChooseVariant) return singlePurchasable ? singlePurchasable.key : '';
      const def = activeVariants.find(row => row.isDefault && initialSlides.some(s => s.variantKey === row.key));
      if (def) return def.key;
      const inStockSlide = initialSlides.find(s => s.variantKey && !s.outOfStock);
      return inStockSlide?.variantKey || initialSlides.find(s => s.variantKey)?.variantKey || '';
    }
    if (autoKey) return autoKey;
    if (mustChooseVariant) return singlePurchasable ? singlePurchasable.key : '';
    return '';
  })();
  const [variant, setVariant] = useState(initialVariantKey);
  const [slideIndex, setSlideIndex] = useState(() => {
    if (!photoMode) return 0;
    if (!initialVariantKey && initialSlides[0]?.variantKey === '') return 0;
    const targetKey = initialVariantKey || initialSlides.find(s => s.variantKey && !s.outOfStock)?.variantKey || initialSlides.find(s => s.variantKey)?.variantKey || '';
    const found = initialSlides.findIndex(s => s.variantKey === targetKey);
    return found >= 0 ? found : 0;
  });
  const videos = useProductVideos(product._id, variant);
  const videoSource = JSON.stringify([variant, ...videos.map(video => video.id)]);
  const [failedSource, setFailedSource] = useState(null);
  const [dismissed, setDismissed] = useState(() => dismissedVideos.has(product._id));
  const [gridWidth, setGridWidth] = useState(0);
  const [galleryFocus, setGalleryFocus] = useState(false);
  const grid = useRef(null);
  const watchButton = useRef(null);
  const handledRequest = useRef(null);
  const [watchRequest, setWatchRequest] = useState(null);
  const watchable = gridWidth >= 224 && videos.length > 0 && failedSource !== videoSource;
  const videoOpen = watchable && !dismissed;
  const setVideoDismissed = useCallback(value => {
    if (value) dismissedVideos.add(product._id);
    else dismissedVideos.delete(product._id);
    setDismissed(value);
  }, [product._id]);
  const videoUnavailable = useCallback(() => setFailedSource(videoSource), [videoSource]);
  useLayoutEffect(() => {
    if (sharedRect && mediaColumnRef.current) {
      animateSharedImageOpen(sharedRect, mediaColumnRef.current, motionProfile.level);
    }
  }, [product._id]);
  const [sellUnit, setSellUnit] = useState('');
  const unselectedRequired = mustChooseVariant && !variant;
  const legacyBaseWithoutStock = separateBaseSize && !variant && !product.stock?.base
    && product.variantSpecificUnits && !Array.isArray(product.baseAllowedUnitKeys);
  const extraUnits = unitPolicy.customerUnitSelection && !unselectedRequired && !legacyBaseWithoutStock
    ? activeSellingUnits(product, unitPolicy, variant)
    : [];
  const selectedUnit = extraUnits.find(u => u.key === sellUnit);
  const activeUnitKey = selectedUnit ? selectedUnit.key : '';
  const unitLabel = selectedUnit ? selectedUnit.name : displayUnit(product.unit, locale);
  const step = selectedUnit ? minimum(selectedUnit.name) : minimum(product.unit);
  const cart = useKiosk(state => state.cart);
  const setBagQuantity = useKiosk(state => state.quantity);
  const stockVariantKey = effectiveStockVariant(product, variant);
  const inBagTotalForProduct = cart
    .filter(row => row.product?._id === product._id)
    .reduce((sum, row) => {
      const unitObj = row.sellUnit ? (product.sellingUnits || []).find(u => u.key === row.sellUnit) : null;
      return sum + (unitObj?.conversion ? Math.round((row.quantity * unitObj.conversion) / 1000) : row.quantity);
    }, 0);
  const inBagBaseQty = cart
    .filter(row => row.product?._id === product._id && effectiveStockVariant(product, row.variant) === stockVariantKey)
    .reduce((sum, row) => {
      if (!row.sellUnit) return sum + row.quantity;
      const unitObj = (product.sellingUnits || []).find(u => u.key === row.sellUnit);
      return sum + (unitObj?.conversion ? Math.round((row.quantity * unitObj.conversion) / 1000) : row.quantity);
    }, 0);
  const exactCartRow = cart.find(
    row => row.product?._id === product._id && (row.variant || '') === (variant || '') && (row.sellUnit || '') === (activeUnitKey || ''),
  );
  const inBagExactUnitQty = exactCartRow?.quantity || 0;
  const inBagExactRow = exactCartRow && inBagExactUnitQty > 0 ? exactCartRow : null;
  const totalBaseStock = (() => {
    const vk = stockVariantKey || 'base';
    let val = product.stock?.[vk] || 0;
    if (!variant && !mustChooseVariant && !separateBaseSize && val <= 0 && (product?.available || 0) > 0) val = product.available;
    return val;
  })();
  const remainingBaseStock = Math.max(0, totalBaseStock - inBagBaseQty);
  const rawStock = unselectedRequired ? (product.available || 0) : availableForUnit(product, variant, activeUnitKey);
  const stock = unselectedRequired
    ? rawStock
    : product.sealedPackTracking
      ? Math.max(0, rawStock - inBagExactUnitQty)
      : selectedUnit?.conversion
        ? wholeUnit(selectedUnit.name)
          ? Math.floor(remainingBaseStock / selectedUnit.conversion) * 1000
          : Math.floor((remainingBaseStock * 1000) / selectedUnit.conversion)
        : Math.max(0, rawStock - inBagBaseQty);
  const [count, setCount] = useState(Math.min(1, qty(stock)) || (qty(stock) > 0 ? step : 0));
  useEffect(() => {
    const maxQ = qty(stock);
    setCount(prev => {
      const numeric = Number(prev || 0);
      if (maxQ <= 0) return 0;
      if (!numeric || numeric < step) return Math.min(1, maxQ) || step;
      if (numeric > maxQ) return maxQ;
      return prev;
    });
  }, [stock, step, variant, activeUnitKey]);
  const selectedVariantObj = activeVariants.find(item => item.key === variant);
  const sizeGroups = new Map();
  if (groupedSizes) {
    for (const option of activeVariants) {
      const label = option.sizeGroup?.trim() || option.name;
      const groupKey = label.toLowerCase();
      const group = sizeGroups.get(groupKey);
      if (group) group.options.push(option);
      else sizeGroups.set(groupKey, { label, options: [option] });
    }
  }
  const selectedSizeGroup = groupedSizes && selectedVariantObj
    ? sizeGroups.get((selectedVariantObj.sizeGroup?.trim() || selectedVariantObj.name).toLowerCase())
    : null;
  const multiAttrMode = !groupedSizes && hasMultiAttributes(product);
  const secondaryAttrs = multiAttrMode
    ? product.variantAttributes.slice(photoMode ? 1 : 0)
    : [];
  const currentAttributes = new Map((selectedVariantObj?.attributes || []).map(attr => [attr.name, attr.value]));
  const showPackOrCustomChips = !multiAttrMode && packSizes.length > 0;
  const chipSectionLabel = typeSlug === 'size' ? packHeading : typeLabel;
  const shade = shadeVariants.find(item => item.key === variant);
  const gallerySlides = buildProductGallerySlides(product, fallbackPhoto, product?.images?.length && useShadeSwatches ? '' : variant);
  const rawPhotos = gallerySlides.map(s => s.src);
  const safeSlideIndex = rawPhotos.length ? Math.min(slideIndex, rawPhotos.length - 1) : 0;
  const activeSlideSrc = rawPhotos[safeSlideIndex] || rawPhotos[0] || '';
  const tintKey = shade?.color && activeSlideSrc && !/\.svg(?:$|\?)/i.test(activeSlideSrc)
    ? `${shade.key}:${shade.color}:${activeSlideSrc}`
    : '';
  const [tintedActive, setTintedActive] = useState(null);
  useEffect(() => {
    if (!tintKey || !shade?.color || !activeSlideSrc) {
      setTintedActive(null);
      return;
    }
    let cancelled = false;
    const targetSrc = activeSlideSrc.startsWith('blob:') || activeSlideSrc.startsWith('data:')
      ? activeSlideSrc
      : photoVariant(activeSlideSrc, 800);
    renderShadeProductImage(targetSrc, shade.color).then(url => {
      if (!cancelled && url) setTintedActive({ key: tintKey, url });
    });
    return () => { cancelled = true; };
  }, [tintKey, shade?.color, activeSlideSrc]);
  const photos = tintKey && tintedActive?.key === tintKey
    ? rawPhotos.map((src, idx) => (idx === safeSlideIndex ? tintedActive.url : src))
    : rawPhotos;
  const remainingProduct = policy.prices && inBagBaseQty > 0
    ? productForRemainingCart(product, stockVariantKey === 'base' ? '' : (stockVariantKey || variant), inBagBaseQty)
    : product;
  const sellMilli = Math.max(milli(step), milli(count || step));
  const quote = policy.prices
    ? priceLine(remainingProduct, variant, sellMilli, 0, 0, product.pricingDay, { sellUnit: activeUnitKey, unitQuantity: sellMilli, policy: unitPolicy })
    : null;
  const bagRowQuote = policy.prices && inBagExactRow
    ? priceLine(product, variant, inBagExactUnitQty, 0, 0, product.pricingDay, { sellUnit: activeUnitKey, unitQuantity: inBagExactUnitQty, policy: unitPolicy })
    : null;
  const effectiveUnitConversion = selectedUnit?.conversion || 0;
  const stepMilli = Math.max(1, milli(step));
  const stepBaseQty = effectiveUnitConversion ? Math.round((stepMilli * effectiveUnitConversion) / 1000) : stepMilli;
  const selectedBaseQty = inBagExactRow
    ? inBagBaseQty
    : inBagBaseQty + (stock > 0 ? (effectiveUnitConversion ? Math.round((sellMilli * effectiveUnitConversion) / 1000) : sellMilli) : 0);
  const consumedBeforeLastUnit = Math.max(0, selectedBaseQty - stepBaseQty);
  const headerUnitProduct = policy.prices && consumedBeforeLastUnit > 0
    ? productForRemainingCart(product, stockVariantKey === 'base' ? '' : (stockVariantKey || variant), consumedBeforeLastUnit)
    : product;
  const displayQuote = policy.prices
    ? priceLine(headerUnitProduct, variant, 1000, 0, 0, product.pricingDay, { sellUnit: activeUnitKey, unitQuantity: 1000, policy: unitPolicy })
    : null;
  const mrpInfo = (stockVariantKey && stockVariantKey !== 'base' && product.mrpUpdateByVariant?.[stockVariantKey])
    || (variant && product.mrpUpdateByVariant?.[variant])
    || product.mrpUpdate
    || null;
  const [detailMrpToast, setDetailMrpToast] = useState(null);
  const prevDetailBaseRef = useRef({ key: '', qty: 0 });
  useEffect(() => {
    const scopeKey = `${product._id}:${stockVariantKey}:${variant}`;
    if (prevDetailBaseRef.current.key !== scopeKey) {
      prevDetailBaseRef.current = { key: scopeKey, qty: selectedBaseQty };
      setDetailMrpToast(null);
      return;
    }
    const prev = prevDetailBaseRef.current.qty;
    prevDetailBaseRef.current.qty = selectedBaseQty;
    const threshold = mrpInfo?.hasPendingMrp ? (mrpInfo.currentQty || 0) : 0;
    const withinWeek = !mrpInfo?.updatedAt || (Date.now() - +new Date(mrpInfo.updatedAt)) <= 7 * 24 * 60 * 60 * 1000;
    if (!policy.prices || !mrpInfo?.hasPendingMrp || threshold <= 0 || !withinWeek) {
      setDetailMrpToast(null);
      return;
    }
    if (prev <= threshold && selectedBaseQty > threshold) {
      setDetailMrpToast({ mrp: mrpInfo.upcomingMrp, price: mrpInfo.upcomingPrice, key: Date.now() });
    } else if (selectedBaseQty <= threshold) {
      setDetailMrpToast(null);
    }
  }, [product._id, stockVariantKey, variant, selectedBaseQty, mrpInfo, policy.prices]);
  useEffect(() => {
    if (!detailMrpToast) return undefined;
    const timer = setTimeout(() => setDetailMrpToast(null), 3600);
    return () => clearTimeout(timer);
  }, [detailMrpToast]);
  const maxInBagForUnit = inBagExactUnitQty + stock;
  const hint = policy.prices && unitPolicy.showOfferSuggestions && stock > 0
    ? offerHint(remainingProduct, activeUnitKey, sellMilli, remainingBaseStock, product.pricingDay, unitPolicy, variant)
    : null;
  const changeVariant = (value, keepSlide = false) => {
    setSelectionError('');
    if (value !== variant) {
      setSellUnit('');
      setWatchRequest(null);
      if (useSia.getState().videoRequest?.id === product._id) useSia.setState({ videoRequest: null });
    }
    setVariant(value);
    if (!keepSlide) {
      if (photoMode) {
        const nextSlides = buildProductGallerySlides(product, fallbackPhoto, value);
        const idx = nextSlides.findIndex(s => s.variantKey === value);
        if (idx >= 0) setSlideIndex(idx);
      } else if (!useShadeSwatches) {
        setSlideIndex(0);
      }
    }
    if (value !== variant) {
      const nextStock = value || !mustChooseVariant ? availableForUnit(product, value) : (product.available || 0);
      setCount(Math.min(1, qty(nextStock)));
    }
  };
  const handleSlideChange = nextIdx => {
    setSlideIndex(nextIdx);
    if (!photoMode) return;
    const target = gallerySlides[nextIdx];
    if (target && target.variantKey !== variant) {
      changeVariant(target.variantKey, true);
    }
  };
  const changeSellUnit = key => {
    setSellUnit(key);
    const nextUnit = extraUnits.find(u => u.key === key);
    const nextStep = nextUnit ? minimum(nextUnit.name) : minimum(product.unit);
    const nextStock = availableForUnit(product, variant, key);
    setCount(Math.min(1, qty(nextStock)) || nextStep);
  };
  useEffect(() => setSiaProduct({ id: product._id, variant, sellUnit: activeUnitKey, quantity: sellMilli }), [product._id, variant, activeUnitKey, sellMilli]);
  useLayoutEffect(() => {
    const element = grid.current;
    const measure = () => setGridWidth(element.clientWidth);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener('resize', measure);
    // The native dialog measures zero until showModal runs in its mount effect.
    const frame = requestAnimationFrame(measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      cancelAnimationFrame(frame);
    };
  }, []);
  useLayoutEffect(() => {
    if (galleryFocus) {
      watchButton.current?.focus({ preventScroll: true });
      setGalleryFocus(false);
    }
  }, [galleryFocus]);
  useLayoutEffect(() => {
    if (!videoRequest || handledRequest.current === videoRequest) return;
    handledRequest.current = videoRequest;
    setWatchRequest(null);
    if (videoRequest.command === 'close') setVideoDismissed(true);
    if (videoOpening(videoRequest.command)) {
      const targetVar = videoRequest.variant || '';
      if (!targetVar || product.variants.some(row => row.key === targetVar)) {
        setVariant(targetVar);
        if (photoMode) {
          const idx = gallerySlides.findIndex(s => s.variantKey === targetVar);
          if (idx >= 0) setSlideIndex(idx);
        } else {
          setSlideIndex(0);
        }
      }
      setVideoDismissed(false);
    }
  }, [videoRequest, product.variants, setVideoDismissed]);
  useEffect(() => () => {
    if (useSia.getState().videoRequest?.id === product._id) useSia.setState({ videoRequest: null });
  }, [product._id]);
  const qtyId = useId();
  const isWhole = selectedUnit ? wholeUnit(selectedUnit.name) : wholeUnit(product.unit);
  const selectedShade = shade;
  const shadeChoices = shadeVariants.length > 0 && (
    <div className="detail-shades grid gap-1.5">
      <div className="detail-shade-label" aria-live="polite">
        <span>{t('Shade', 'शेड')}</span>
        <strong>{selectedShade?.name || t('Default', 'डिफ़ॉल्ट')}</strong>
        {selectedShade?.shadeNumber && <small>{selectedShade.shadeNumber}</small>}
        {selectedShade?.finish && <span>{selectedShade.finish}</span>}
        {selectedShade && <span>{availableForUnit(product, variant, activeUnitKey) > 0 ? t('In stock', 'स्टॉक में') : t('Out of stock', 'स्टॉक नहीं')}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t('Shades', 'शेड्स')} onKeyDown={event => {
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
        const options = Array.from(event.currentTarget.querySelectorAll('[role="radio"]'));
        const index = options.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        const step = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
        const target = event.key === 'Home' ? options[0] : event.key === 'End' ? options.at(-1) :
          options[(index + step + options.length) % options.length];
        target.focus();
        target.click();
      }}>
        <button
          type="button"
          role="radio"
          aria-checked={variant === ''}
          tabIndex={variant === '' ? 0 : -1}
          aria-label={t('Default / Standard', 'डिफ़ॉल्ट / सामान्य')}
          title={t('Default / Standard', 'डिफ़ॉल्ट / सामान्य')}
          onClick={() => changeVariant('')}
          className={'shade-swatch relative inline-flex h-7 w-7 sm:h-[26px] sm:w-[26px] lg:h-6 lg:w-6 !min-h-0 !min-w-0 items-center justify-center rounded-full border p-0.5 text-[10px] font-bold transition-all ' + (variant === '' ? 'border-accent bg-tint text-ink ring-1 ring-accent/50' : 'border-line bg-soft text-muted hover:text-ink')}
        >
          <span className="size-3.5 sm:size-3 lg:size-3 shrink-0 rounded-full border border-dashed border-current opacity-80" aria-hidden="true" />
        </button>
        {shadeVariants.map(item => {
          const selected = variant === item.key;
          const available = availableForUnit(product, item.key) > 0;
          const names = [item.name, item.shadeNumber, item.finish, available ? t('In stock','स्टॉक में') : t('Out of stock','स्टॉक नहीं')];
          if (policy.prices && item.price !== undefined) names.push(price(item.price, settings.currency, locale));
          const label = names.filter(Boolean).join(', ');
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              aria-label={label}
              title={label}
              onClick={() => changeVariant(item.key)}
              className={'shade-swatch relative inline-flex h-7 w-7 sm:h-[26px] sm:w-[26px] lg:h-6 lg:w-6 !min-h-0 !min-w-0 items-center justify-center rounded-full border p-0.5 transition-colors ' + (selected ? 'border-focus bg-tint text-ink ring-1 ring-accent/50' : 'border-line bg-soft text-muted hover:text-ink')}
              data-stock={available ? 'available' : 'out'}
            >
              <span className="h-[18px] w-[18px] sm:h-4 sm:w-4 lg:h-[15px] lg:w-[15px] shrink-0 rounded-full border border-black/20 shadow-xs transition-all" style={{ background: item.color || 'var(--border)' }} />
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">{t('Digital shades are approximate.', 'स्क्रीन पर दिखने वाले शेड अनुमानित हैं।')}</p>
    </div>
  );
  const productActions = (
    <div className="detail-icon-actions" role="group" aria-label={t('Product actions', 'उत्पाद क्रियाएं')}>
      {!compact && policy.favourites && (
        <button
          type="button"
          className="detail-icon-button favourite-heart-btn"
          aria-label={t('Favourite', 'पसंदीदा')}
          aria-pressed={profile.favourites.includes(product._id)}
          title={t('Favourite', 'पसंदीदा')}
          onClick={() => {
            const added = !profile.favourites.includes(product._id);
            haptic(added ? 'light' : 'selection');
            toggle('favourites', product._id);
          }}
        >
          <motion.span
            className="inline-flex"
            key={profile.favourites.includes(product._id) ? 'fav' : 'unfav'}
            animate={layoutMotion ? { scale: profile.favourites.includes(product._id) ? [1, 1.28, 1] : 1 } : undefined}
            transition={MOTION_SPRINGS.badge}
          >
            <Heart size={17} fill={profile.favourites.includes(product._id) ? 'currentColor' : 'none'} />
          </motion.span>
        </button>
      )}
      {shopping && (
        <button
          type="button"
          className="detail-icon-button"
          aria-label={t('Add to shopping list', 'सूची में जोड़ें')}
          title={t('Add to shopping list', 'सूची में जोड़ें')}
          onClick={() => addToList(product._id, variant, milli(count) || 1000)}
        ><ListPlus size={17} /></button>
      )}
      {policy.voiceAssistant && policy.productNarration && (
        <button
          type="button"
          className="detail-icon-button"
          aria-label={t('Read product information', 'उत्पाद की जानकारी सुनें')}
          title={t('Listen', 'सुनें')}
          onClick={() => onSpeak(product)}
        ><Volume2 size={17} /></button>
      )}
      {policy.viewer3D && <MediaAction iconOnly product={product} locale={locale} onView={onView} />}
    </div>
  );
  const offers = (quote?.savings && quote.appliedOffer || hint) && (
    <div className="detail-video-offers">
      {!!quote?.savings && quote.appliedOffer && (
        <p className="text-xs font-semibold text-accent-text">
          {quote.appliedOffer}
        </p>
      )}
      {hint && (
        <div className="detail-offer-hint">
          <span>
            <Sparkles size={14} />
            {hint.addQty
              ? t(`Add ${hint.addQty} more to save ${price(hint.savings, settings.currency, locale)} (${hint.label})`, `${hint.addQty} और जोड़ें और ${price(hint.savings, settings.currency, locale)} बचाएं`)
              : hint.label}
          </span>
          {shopping && <button type="button" onClick={() => setCount(hint.targetQty)}>{t('Apply', 'लागू करें')}</button>}
        </div>
      )}
    </div>
  );
  const descriptionText=String(product.description||'').trim();
  const vitaminLine=descriptionText.match(/\bVitamins?(?:\s+include\s+|\s*:\s*)([^.!?]+)[.!?]?/i);
  const text=vitaminLine?descriptionText.replace(vitaminLine[0],'').trim():descriptionText;
  const description=descriptionText&&<section className="retail-detail-description text-sm leading-relaxed text-muted">
    <h3 className="font-semibold text-ink">{t('Description', 'विवरण')}</h3>
    <div className="mt-1 grid gap-1">
      {vitaminLine&&<p className="font-semibold text-ink">Vitamins: {vitaminLine[1].trim()}</p>}
      {text&&<p>{text.split(/(\bVitamin\s+[A-EK](?:\d{1,2})?\b)/gi).map((part,index)=>
        index%2?<strong className="font-semibold text-ink" key={index}>{part}</strong>:part)}</p>}
    </div>
  </section>;
  const closeVideo = () => {
    setVideoDismissed(true);
    setWatchRequest(null);
    setGalleryFocus(true);
    if (useSia.getState().videoRequest?.id === product._id) useSia.setState({ videoRequest: null });
  };
  const activeRequest = watchRequest || (videoRequest?.variant === variant && videoRequest.command !== 'close' ? videoRequest : null);
  const mobileHeaderActions = compact ? <>
    {policy.favourites && (
      <button
        type="button"
        className="icon-button favourite-heart-btn"
        aria-label={t('Favourite', 'पसंदीदा')}
        aria-pressed={profile.favourites.includes(product._id)}
        onClick={() => {
          const added = !profile.favourites.includes(product._id);
          haptic(added ? 'light' : 'selection');
          toggle('favourites', product._id);
        }}
      >
        <AppHeartIcon filled={profile.favourites.includes(product._id)} size={18} />
      </button>
    )}
    <button
      type="button"
      className="icon-button"
      aria-label={t('Share product', 'उत्पाद साझा करें')}
      onClick={async () => {
        const res = await shareContent({
          title: localName(product, locale),
          text: `${localName(product, locale)} · ${settings.name}`,
          url: window.location.href,
        });
        if (res === 'copied') message(t('Link copied', 'लिंक कॉपी किया गया'));
      }}
    >
      <AppShareIcon size={18} />
    </button>
  </> : null;
  const buyBar = shopping && (
    <form className="detail-buy" onSubmit={async event => {
      event.preventDefault();
      if (mustChooseVariant && !variant) {
        const promptText = locale === 'hi'
          ? `कृपया अपना पसंदीदा ${typeLabel} चुनें।`
          : `Please select your preferred ${typeLabel.toLowerCase()}.`;
        setSelectionError(promptText);
        haptic('warning');
        message(promptText, 'error');
        variantSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (photoMode) mediaColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const rect = (mediaColumnRef.current || event.currentTarget.querySelector('button[type="submit"], button.primary'))?.getBoundingClientRect?.() || null;
      const ok = await onAdd(product, variant, milli(count), activeUnitKey);
      if (ok) flyToBag(rect, quality, photos[safeSlideIndex] || photos[0]);
    }}>
      <div className="field detail-qty-field">
        <label htmlFor={qtyId} className={compact ? 'sr-only' : undefined}>
          {t('Quantity', 'मात्रा')} ({unitLabel})
        </label>
        <div className="detail-stepper">
          <button
            type="button"
            className="detail-stepper-btn"
            aria-label={t('Decrease quantity', 'मात्रा घटाएं')}
            disabled={inBagExactRow ? false : (!stock || Number(count) <= step)}
            onClick={() => {
              if (inBagExactRow) {
                haptic('selection');
                const bagStepMilli = milli(isWhole ? 1 : step);
                const nextMilli = inBagExactUnitQty <= bagStepMilli ? 0 : inBagExactUnitQty - bagStepMilli;
                setBagQuantity(inBagExactRow.key, nextMilli);
                return;
              }
              setCount(Math.max(step, Number(count || step) - (isWhole ? 1 : step)));
            }}
          >
            <Minus size={16} />
          </button>
          <input
            placeholder={t("Qty", "मात्रा")}
            id={qtyId}
            type="number"
            min={inBagExactRow ? 0 : (stock > 0 ? step : 0)}
            max={qty(inBagExactRow ? maxInBagForUnit : stock)}
            step={step}
            required
            value={inBagExactRow ? qty(inBagExactUnitQty) : count}
            disabled={inBagExactRow ? false : !stock}
            aria-label={t('Quantity', 'मात्रा')}
            onChange={event => {
              if (inBagExactRow) {
                const parsed = Number(event.target.value);
                if (!Number.isFinite(parsed) || parsed <= 0) {
                  setBagQuantity(inBagExactRow.key, 0);
                } else {
                  setBagQuantity(inBagExactRow.key, Math.min(maxInBagForUnit, milli(parsed)));
                }
                return;
              }
              setCount(event.target.value);
            }}
          />
          <button
            type="button"
            className="detail-stepper-btn"
            aria-label={t('Increase quantity', 'मात्रा बढ़ाएं')}
            disabled={!stock || (!inBagExactRow && Number(count) >= qty(stock))}
            onClick={() => {
              if (inBagExactRow) {
                haptic('selection');
                const bagStepMilli = milli(isWhole ? 1 : step);
                setBagQuantity(inBagExactRow.key, Math.min(maxInBagForUnit, inBagExactUnitQty + bagStepMilli));
                return;
              }
              setCount(Math.min(qty(stock), Number(count || 0) + (isWhole ? 1 : step)));
            }}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      {inBagExactRow ? (
        <button
          className="primary"
          type="button"
          onClick={() => {
            if (onOpenBag) onOpenBag();
            else onClose?.();
          }}
        >
          <ShoppingBag size={15} />
          <span>
            {t('View bag', 'बैग देखें')}
            {bagRowQuote ? ` · ${price(bagRowQuote.net, settings.currency, locale)}` : ''}
          </span>
        </button>
      ) : (
        <button className="primary" type="submit" disabled={!stock}>
          <ShoppingBag size={15} />
          <span>
            {!rawStock && !unselectedRequired
              ? t('Out of stock', 'स्टॉक में नहीं')
              : !stock && !unselectedRequired
                ? t(`All in bag (${qty(inBagTotalForProduct)})`, `सभी बैग में (${qty(inBagTotalForProduct)})`)
                : unselectedRequired
                  ? t(`Select ${typeLabel}`, `${typeLabel} चुनें`)
                  : t('Add to bag', 'बैग में जोड़ें')}
            {quote && stock > 0 && !unselectedRequired ? ` · ${price(quote.net, settings.currency, locale)}` : ''}
          </span>
        </button>
      )}
    </form>
  );
  return (
    <Dialog fullscreenMobile backLabel={t('Back', 'वापस')} subtitle={product.brand || singleSize} actions={mobileHeaderActions} footer={compact ? buyBar : null} wide scrollLayout fixedHeader className="detail-dialog retail-detail-dialog" title={localName(product, locale)} onClose={onClose}
      titleAccessory={
        <button className="sia-inline detail-header-sia" data-animate={animation || undefined} type="button" aria-label={t('Ask SIA about this product', 'इस उत्पाद के बारे में SIA से पूछें')} onClick={() => useSia.getState().open()}>
          <SiaAvatar compact />{t('Ask SIA', 'SIA से पूछें')}
        </button>
      }
    >
      {compact && dismissed && watchable && (
        <div className="retail-detail-assistant">
          <button ref={watchButton} type="button" className="text-button detail-watch-video" onClick={() => {
            setWatchRequest({ command: 'open' });
            setVideoDismissed(false);
          }}><Play size={15} aria-hidden="true" />{t('Watch product video', 'उत्पाद वीडियो देखें')}</button>
        </div>
      )}
      <div ref={grid} className="detail-grid" data-video-open={videoOpen || undefined} data-video-wide={(!compact && videoOpen && gridWidth >= 640) || undefined}>
        <AnimatePresence mode="popLayout">
          {videoOpen && <ProductVideo key="video" source={videoSource} videos={videos} locale={locale} request={activeRequest} onClose={closeVideo} onUnavailable={videoUnavailable} animated={layoutMotion} />}
        </AnimatePresence>
        <motion.div ref={mediaColumnRef} className="detail-media-column" layout={layout} transition={layoutSpring}>
          <ImageCarousel
            detail
            swipeOnly={compact}
            showFullscreen={!compact}
            key={product._id}
            identity={product._id}
            motionEnabled={animation && policy.animationIntensity > 0}
            images={photos}
            slideMeta={photoMode ? gallerySlides.map(s => ({ key: s.key, variantKey: s.variantKey, label: s.variantName, outOfStock: s.outOfStock })) : null}
            activeIndex={safeSlideIndex}
            onIndexChange={handleSlideChange}
            name={localName(product, locale)}
            locale={locale}
            detailActions={videoOpen ? null : productActions}
            overlay={(
              <div className="detail-image-overlay">
                <div>{displayQuote?.percent > 0 && <OfferBadge quote={displayQuote} locale={locale} animated={animation} />}</div>
                <AnimatePresence>
                  {detailMrpToast && (
                    <motion.div
                      key={detailMrpToast.key}
                      role="status"
                      aria-live="polite"
                      initial={layoutMotion ? { opacity: 0, y: -6, scale: 0.94 } : false}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={layoutMotion ? { opacity: 0, y: -4, scale: 0.96 } : { opacity: 0 }}
                      transition={MOTION_SPRINGS.badge}
                      className="detail-mrp-popup"
                    >
                      {t(
                        `New product · New MRP ${price(detailMrpToast.mrp, settings.currency, locale)}${detailMrpToast.price !== detailMrpToast.mrp ? ` (${price(detailMrpToast.price, settings.currency, locale)})` : ''}`,
                        `नया प्रोडक्ट · नई MRP ${price(detailMrpToast.mrp, settings.currency, locale)}${detailMrpToast.price !== detailMrpToast.mrp ? ` (${price(detailMrpToast.price, settings.currency, locale)})` : ''}`,
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          />
          {!compact && dismissed && watchable && (
            <button ref={watchButton} type="button" className="text-button detail-watch-video" onClick={() => {
              setWatchRequest({ command: 'open' });
              setVideoDismissed(false);
            }}><Play size={15} aria-hidden="true" />{t('Watch product video', 'उत्पाद वीडियो देखें')}</button>
          )}
        </motion.div>
        <motion.div className="detail-info-position" layout={layout} transition={layoutSpring}>
        <div className="detail-info store-detail-copy retail-detail-copy">
          {(product.brand || singleSize) && (
            <div className="retail-detail-identity flex flex-wrap items-center gap-x-3 gap-y-1">
              {product.brand && <span>{product.brand}</span>}
              {singleSize && <span>{singleSize}</span>}
            </div>
          )}
          {compact && <h2 className="retail-detail-full-title">{localName(product, locale)}</h2>}
          <div className="detail-price-box">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <RetailPrice quote={displayQuote} currency={settings.currency} locale={locale} animated={animation} />
              <span className={'showroom-stock ' + (rawStock ? 'stock-available' : 'stock-unavailable')}>
                <i aria-hidden="true" />
                <span>
                  {unselectedRequired
                    ? (rawStock ? t(`In stock · Choose ${typeLabel.toLowerCase()}`, `स्टॉक में · ${typeLabel} चुनें`) : t('Out of stock', 'स्टॉक में नहीं'))
                    : !rawStock
                      ? t('Out of stock', 'स्टॉक में नहीं')
                      : inBagTotalForProduct > 0
                        ? t(
                            stock > 0
                              ? `${qty(inBagTotalForProduct)} in bag · ${qty(stock)} left`
                              : `All ${qty(inBagTotalForProduct)} in bag`,
                            stock > 0
                              ? `${qty(inBagTotalForProduct)} बैग में · ${qty(stock)} बाकी`
                              : `सभी ${qty(inBagTotalForProduct)} बैग में`,
                          )
                        : t('In stock', 'स्टॉक में')}
                </span>
              </span>
            </div>
            {photoMode && selectedVariantObj && (
              <p className="mt-1 text-sm text-muted">
                {typeLabel}: <span className="font-semibold text-ink">{selectedVariantObj.name}</span>
                {selectedVariantObj.size ? ` · ${selectedVariantObj.size}` : ''}
                {selectedVariantObj.finish ? ` · ${selectedVariantObj.finish}` : ''}
                {displayQuote?.percent > 0 ? <span className="ml-1.5 font-semibold text-accent-text">· {displayQuote.percent}% {t('OFF', 'छूट')}</span> : null}
              </p>
            )}
            {photoMode && unselectedRequired && (
              <p className="mt-1 text-xs font-semibold text-accent-text">
                {t(`Please select your preferred ${typeLabel.toLowerCase()} photo below`, `नीचे पसंदीदा ${typeLabel} फोटो चुनें`)}
              </p>
            )}
            {photoMode && selectionError && <p role="alert" className="form-error mt-1">{selectionError}</p>}
            {offers}
          </div>
          {shadeChoices}
          {secondaryAttrs.map((attr, index) => {
            const preceding = product.variantAttributes.slice(0, index + (photoMode ? 1 : 0));
            if (preceding.some(({ name }) => !currentAttributes.has(name))) return null;
            const choices = new Map();
            for (const option of activeVariants) {
              const attributes = new Map((option.attributes || []).map(pair => [pair.name, pair.value]));
              if (preceding.some(({ name }) => attributes.get(name) !== currentAttributes.get(name))) continue;
              const value = attributes.get(attr.name);
              if (!value) continue;
              const available = availableForUnit(product, option.key) > 0;
              const current = choices.get(value);
              if (!current || option.key === variant || (available && !current.available && current.option.key !== variant)) {
                choices.set(value, { option, available });
              }
            }
            if (!choices.size) return null;
            return (
              <div key={attr.name} ref={index === 0 ? variantSectionRef : undefined} className="detail-option-group" role="group" aria-label={attr.name}>
                <span className="detail-option-heading">{attr.name}</span>
                {index === 0 && selectionError && <p role="alert" className="form-error">{selectionError}</p>}
                <div className="detail-size-list">
                  {[...choices].map(([value, { option, available }]) => (
                      <DetailOption
                        key={value}
                        label={value}
                        active={currentAttributes.get(attr.name) === value}
                        disabled={!available}
                        onClick={() => { haptic('selection'); changeVariant(option.key); }}
                      />
                  ))}
                </div>
              </div>
            );
          })}
          {groupedSizes && (
            <div ref={variantSectionRef} className="detail-option-group detail-size-options" role="group" aria-label={t('Size', 'साइज़')}>
              <span className="detail-option-heading">{t('Size', 'साइज़')}</span>
              {selectionError && <p role="alert" className="form-error">{selectionError}</p>}
              <div className="detail-size-list">
                {[...sizeGroups.values()].map(group => (
                  <DetailOption key={group.label} label={group.label} active={group === selectedSizeGroup} onClick={() => {
                    if (group === selectedSizeGroup) return;
                    const option = group.options.find(item => availableForUnit(product, item.key) > 0) || group.options[0];
                    changeVariant(option.key);
                  }} />
                ))}
              </div>
            </div>
          )}
          {selectedSizeGroup?.options.length > 1 && (
            <div className="detail-option-group" role="group" aria-label={t('Variant', 'वेरिएंट')}>
              <span className="detail-option-heading">{t('Variant', 'वेरिएंट')}</span>
              <div className="detail-size-list">
                {selectedSizeGroup.options.map(item => {
                  const single = policy.prices ? priceLine(product, item.key, 1000, 0, 0, product.pricingDay, { policy: unitPolicy }) : null;
                  return <DetailOption key={item.key} label={item.name} amount={single && price(single.net, settings.currency, locale)}
                    active={item.key === variant} onClick={() => changeVariant(item.key)} />;
                })}
              </div>
            </div>
          )}
          {showPackOrCustomChips && (
              <div ref={variantSectionRef} className="detail-option-group detail-size-options" role="group" aria-label={chipSectionLabel}>
                <span className="detail-option-heading">{chipSectionLabel}</span>
                {selectionError && <p role="alert" className="form-error">{selectionError}</p>}
                <div className="detail-size-list">
                  {packSizes.map(item => {
                    const sizeQuote = policy.prices && typeSlug !== 'size'
                      ? priceLine(product, item.key, 1000, 0, 0, product.pricingDay, { policy: unitPolicy })
                      : null;
                    return (
                      <DetailOption
                        key={item.key || 'base'}
                        label={item.label}
                        amount={sizeQuote && price(sizeQuote.net, settings.currency, locale)}
                        active={variant === item.key}
                        onClick={() => changeVariant(item.key)}
                      />
                    );
                  })}
                </div>
              </div>
          )}
          {extraUnits.length > 0 && (
            <div className="detail-option-group detail-unit-options" role="group" aria-label={unitHeading}>
              <div className="detail-unit-heading">
                <span className="detail-option-heading">{unitHeading}</span>
                {selectedUnit && (
                  <button className="text-button" type="button" onClick={() => changeSellUnit('')}>
                    {t('Buy single piece', 'एक पीस खरीदें')}
                  </button>
                )}
              </div>
              <div className="detail-size-list">
                {extraUnits.map(unit => {
                  const unitQuote = policy.prices
                    ? priceLine(product, variant, 1000, 0, 0, product.pricingDay, { sellUnit: unit.key, unitQuantity: 1000, policy: unitPolicy })
                    : null;
                  const unitAvail = availableForUnit(product, variant, unit.key);
                  const included = unit.conversion / 1000;
                  let label = unit.name;
                  if (included > 1) {
                    if (unit.name.toLowerCase() === product.unit?.toLowerCase()) {
                      label = t(`Pack of ${included}`, `${included} पीस का पैक`);
                    } else if (!unit.name.match(/\d+(?:\.\d+)?/g)?.some(number => Number(number) === included)) {
                      label = `${unit.name} (${included} ${displayUnit(product.unit, locale)})`;
                    }
                  }
                  return (
                    <DetailOption
                      key={unit.key}
                      label={label}
                      amount={unitQuote && price(unitQuote.net, settings.currency, locale)}
                      active={activeUnitKey === unit.key}
                      disabled={unitAvail < milli(minimum(unit.name))}
                      onClick={() => changeSellUnit(unit.key)}
                    />
                  );
                })}
              </div>
            </div>
          )}
          {!compact && buyBar}
          {videoOpen && productActions}
          {description}
        </div>
        </motion.div>
      </div>
      {relatedProducts.length > 0 && (
        <motion.section layout={layout} transition={layoutSpring} className="detail-related" aria-label={t('Related products', 'संबंधित उत्पाद')}>
          <h3>{t('Related products', 'संबंधित उत्पाद')}</h3>
          <div className="detail-related-strip">
            {relatedProducts.map(item => {
              const itemQuote = policy.prices && Number.isInteger(item.price)
                ? priceLine(item, catalogueVariant(item).key, 1000, 0, 0, item.pricingDay, { policy: effectiveUnitPolicy(item, settings) })
                : null;
              const relatedBagQty = cart
                .filter(row => row.product?._id === item._id)
                .reduce((sum, row) => {
                  const unitObj = row.sellUnit ? (item.sellingUnits || []).find(u => u.key === row.sellUnit) : null;
                  return sum + (unitObj?.conversion ? Math.round((row.quantity * unitObj.conversion) / 1000) : row.quantity);
                }, 0);
              return (
                <motion.button
                  key={item._id}
                  type="button"
                  whileHover={animation ? { y: -3 } : undefined}
                  whileTap={animation ? { scale: 0.97 } : undefined}
                  className="detail-related-card"
                  onClick={() => onOpen?.(item)}
                >
                  <img src={photoVariant(imageFor(item, categories), 320)} alt="" loading="lazy" />
                  <strong className="detail-related-name line-clamp-2">{localName(item, locale)}</strong>
                  {relatedBagQty > 0 && (
                    <span className="detail-related-bag-badge">
                      {t(`${qty(relatedBagQty)} in bag`, `${qty(relatedBagQty)} बैग में`)}
                    </span>
                  )}
                  {itemQuote && <RetailPrice compact quote={itemQuote} currency={settings.currency} locale={locale} />}
                </motion.button>
              );
            })}
          </div>
        </motion.section>
      )}
    </Dialog>
  );
}
