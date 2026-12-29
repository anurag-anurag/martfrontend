import { activeProductVariants, effectiveStockVariant, priceLine, productForRemainingCart, requiresVariantSelection, variantTypeLabel } from '../../../Shared/pricing.mjs';
import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Volume2 } from 'lucide-react';
import { AppHeartIcon } from './app-icons.jsx';
import { MOTION_SPRINGS } from '../../animations/motion-presets.js';
import { useAppMotion } from './app-motion.jsx';
import { imageFor, price, qty } from '../../services/api.js';
import { isCapacitorApp } from '../../services/runtime.js';
import { OfferBadge, RetailPrice } from './retail-price.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { flyToBag } from '../../animations/gsap-store.js';
import { useKiosk } from '../../store/kiosk.js';
import { availableForUnit, buildProductGallerySlides, catalogueVariant, effectiveUnitPolicy, localName, photoVariant, phrase, wholeUnit } from '../../utils/kiosk.js';

export const ProductCard = memo(function ProductCard({
  product,
  categories,
  locale,
  settings,
  collection,
  paused,
  onOpen,
  onFavourite,
  favourites,
  onSpeak,
  quality,
  compact = false,
  onPhotos,
  onQuickAdd,
  priority = false,
}) {
  const t = (a, b) => phrase(locale, a, b);
  const { haptic } = useAppMotion();
  const mediaRef = useRef(null);
  const [adding, setAdding] = useState(false);
  const cart = useKiosk(state => state.cart);
  const setBagQuantity = useKiosk(state => state.quantity);
  const {key:activeVariantKey,hasSizes} = catalogueVariant(product);
  const activeVariants = activeProductVariants(product);
  const mustChooseVariant = requiresVariantSelection(product);
  const variantTypeText = activeVariants.length ? variantTypeLabel(product, locale) : '';
  const variantCountText = activeVariants.length > 0
    ? `${activeVariants.length} ${variantTypeText}${locale !== 'hi' && activeVariants.length > 1 && !variantTypeText.endsWith('s') ? 's' : ''}`
    : '';
  const name = localName(product, locale);
  const native = isCapacitorApp();
  const Title = native ? 'button' : 'a';
  const policy = settings.experience;
  const unitPolicy = effectiveUnitPolicy(product, settings);
  const activeUnitKey = '';
  const unitStock = availableForUnit(product, activeVariantKey, activeUnitKey);
  const inStock = mustChooseVariant
    ? product.available > 0
    : product.sealedPackTracking
      ? unitStock > 0
      : hasSizes
        ? unitStock > 0
        : product.available > 0 && unitStock > 0;
  const stockVariantKey = effectiveStockVariant(product, activeVariantKey);
  const productRows = cart.filter(row => row.product?._id === product._id);
  const exactCartRow = productRows.find(
    row => (row.variant || '') === (activeVariantKey || '') && !(row.sellUnit || ''),
  );
  const activeCartRow = exactCartRow || (productRows.length === 1 ? productRows[0] : null);
  const inBagTotalDisplay = productRows.reduce((sum, row) => {
    const unitObj = row.sellUnit ? (product.sellingUnits || []).find(u => u.key === row.sellUnit) : null;
    return sum + (unitObj?.conversion ? Math.round((row.quantity * unitObj.conversion) / 1000) : row.quantity);
  }, 0);
  const inBagBaseForStockVariant = productRows
    .filter(row => effectiveStockVariant(product, row.variant) === stockVariantKey)
    .reduce((sum, row) => {
      const unitObj = row.sellUnit ? (product.sellingUnits || []).find(u => u.key === row.sellUnit) : null;
      return sum + (unitObj?.conversion ? Math.round((row.quantity * unitObj.conversion) / 1000) : row.quantity);
    }, 0);
  const remainingProduct = policy.prices && inBagBaseForStockVariant > 0
    ? productForRemainingCart(product, stockVariantKey === 'base' ? '' : (stockVariantKey || activeVariantKey), inBagBaseForStockVariant)
    : product;
  const quote = policy.prices
    ? priceLine(remainingProduct, activeVariantKey, 1000, 0, 0, product.pricingDay, { sellUnit: activeUnitKey, unitQuantity: 1000, policy: unitPolicy })
    : null;
  const mrpInfo = (activeVariantKey && product.mrpUpdateByVariant?.[activeVariantKey]) || product.mrpUpdate || null;
  const [mrpToast, setMrpToast] = useState(null);
  const prevBagBaseRef = useRef(null);
  useEffect(() => {
    if (prevBagBaseRef.current === null) {
      prevBagBaseRef.current = inBagBaseForStockVariant;
      return;
    }
    const prev = prevBagBaseRef.current;
    prevBagBaseRef.current = inBagBaseForStockVariant;
    const threshold = mrpInfo?.hasPendingMrp ? (mrpInfo.currentQty || 0) : 0;
    const withinWeek = !mrpInfo?.updatedAt || (Date.now() - +new Date(mrpInfo.updatedAt)) <= 7 * 24 * 60 * 60 * 1000;
    if (!policy.prices || !mrpInfo?.hasPendingMrp || threshold <= 0 || !withinWeek) {
      setMrpToast(null);
      return;
    }
    if (prev <= threshold && inBagBaseForStockVariant > threshold) {
      setMrpToast({ mrp: mrpInfo.upcomingMrp, price: mrpInfo.upcomingPrice, key: Date.now() });
    } else if (inBagBaseForStockVariant <= threshold) {
      setMrpToast(null);
    }
  }, [inBagBaseForStockVariant, mrpInfo, policy.prices]);
  useEffect(() => {
    if (!mrpToast) return undefined;
    const timer = setTimeout(() => setMrpToast(null), 3600);
    return () => clearTimeout(timer);
  }, [mrpToast]);
  const saved = favourites.includes(product._id);
  const images = buildProductGallerySlides(product, imageFor(product, categories)).map(s => s.src);
  const motionEnabled = policy.animations && policy.animationIntensity > 0 && quality?.resolved !== 'disabled';

  const add = async (event) => {
    if (mustChooseVariant) {
      haptic('selection');
      onOpen(product, (mediaRef.current || event.currentTarget)?.getBoundingClientRect?.() || null);
      return;
    }
    const sourceRect = (mediaRef.current || event.currentTarget)?.getBoundingClientRect?.() || null;
    setAdding(true);
    try {
      const ok = await onQuickAdd(product, activeUnitKey, activeVariantKey);
      if (ok) flyToBag(sourceRect, quality, photoVariant(images[0], 320));
    } finally {
      setAdding(false);
    }
  };

  const stepUnitName = activeCartRow?.sellUnit
    ? ((product.sellingUnits || []).find(u => u.key === activeCartRow.sellUnit)?.name || product.unit)
    : product.unit;
  const step = wholeUnit(stepUnitName) ? 1000 : Math.min(activeCartRow?.quantity || 1000, 1000);
  const maxForRow = activeCartRow
    ? availableForUnit(product, activeCartRow.variant || '', activeCartRow.sellUnit || '')
    : unitStock;
  const shownStepperQty = activeCartRow ? activeCartRow.quantity : inBagTotalDisplay;
  const canIncrementStepper = activeCartRow
    ? activeCartRow.quantity < maxForRow
    : inStock;

  const stepDown = () => {
    if (adding) return;
    if (activeCartRow) {
      haptic('selection');
      const nextQty = activeCartRow.quantity <= step ? 0 : activeCartRow.quantity - step;
      setBagQuantity(activeCartRow.key, nextQty);
    } else {
      haptic('selection');
      onOpen(product, mediaRef.current?.getBoundingClientRect?.() || null);
    }
  };

  const stepUp = async (event) => {
    if (adding) return;
    if (mustChooseVariant && !activeCartRow) {
      haptic('selection');
      onOpen(product, (mediaRef.current || event.currentTarget)?.getBoundingClientRect?.() || null);
      return;
    }
    if (activeCartRow && (activeCartRow.sellUnit || !wholeUnit(stepUnitName) || mustChooseVariant)) {
      haptic('selection');
      setBagQuantity(activeCartRow.key, Math.min(activeCartRow.quantity + step, maxForRow));
      return;
    }
    await add(event);
  };

  const addButton = onQuickAdd && (
    inBagTotalDisplay > 0 ? (
      <div className="retail-card-stepper rounded-md text-xs font-bold" role="group" aria-label={t('Bag quantity', 'बैग मात्रा') + ' · ' + name}>
        <button
          type="button"
          className="retail-card-step"
          disabled={adding}
          onClick={stepDown}
          aria-label={t('Decrease quantity', 'मात्रा घटाएं') + ' · ' + name}
        >
          <Minus size={13} aria-hidden="true" />
        </button>
        <span className="retail-card-qty">{qty(shownStepperQty)}</span>
        <button
          type="button"
          className="retail-card-step"
          disabled={adding || !canIncrementStepper}
          onClick={stepUp}
          aria-label={t('Increase quantity', 'मात्रा बढ़ाएं') + ' · ' + name}
        >
          <Plus size={13} aria-hidden="true" />
        </button>
      </div>
    ) : (
      <button
        type="button"
        className="retail-bag-action rounded-md text-xs font-bold transition-colors motion-reduce:transition-none"
        disabled={!inStock || adding}
        aria-busy={adding}
        onClick={add}
        aria-label={t('Add to bag', 'बैग में जोड़ें') + ' · ' + name}
      >
        <Plus size={13} aria-hidden="true"/><span>{adding ? t('Adding…', 'जोड़ रहे हैं…') : t('Add', 'जोड़ें')}</span>
      </button>
    )
  );
  const narration = policy.voiceAssistant && policy.productNarration;
  const availability = (
    <span className={'retail-card-stock ' + (inStock ? 'stock-available' : 'stock-unavailable')}>
      <i aria-hidden="true"/>{inStock ? t('In stock', 'स्टॉक में') : t('Out of stock', 'स्टॉक में नहीं')}
    </span>
  );
  const size = product.netQuantity && product.netUnit ? product.netQuantity + ' ' + product.netUnit : '';

  return (
    <article className="product-card showroom-card retail-product-card group relative flex min-w-0 flex-col overflow-hidden">
      <div ref={mediaRef} className="product-image showroom-image retail-product-media">
        <ImageCarousel
          identity={product._id + collection}
          swipeOnly={compact}
          priority={priority}
          autoplay={policy.slideshow && !paused && motionEnabled}
          motionEnabled={motionEnabled}
          interval={policy.slideshowMs}
          images={images}
          name={name}
          locale={locale}
          onOpen={(index) => onPhotos(product, index, mediaRef.current?.getBoundingClientRect?.() || null)}
        />
        <OfferBadge quote={quote} locale={locale} animated={motionEnabled} />
        {availability}
        <AnimatePresence>
          {mrpToast && (
            <motion.div
              key={mrpToast.key}
              role="status"
              aria-live="polite"
              initial={motionEnabled ? { opacity: 0, y: 10, scale: 0.94 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, y: 8, scale: 0.96 } : { opacity: 0 }}
              transition={MOTION_SPRINGS.badge}
              className="retail-card-mrp-popup"
            >
              {t(
                `New product · New MRP ${price(mrpToast.mrp, settings.currency, locale)}${mrpToast.price !== mrpToast.mrp ? ` (${price(mrpToast.price, settings.currency, locale)})` : ''}`,
                `नया प्रोडक्ट · नई MRP ${price(mrpToast.mrp, settings.currency, locale)}${mrpToast.price !== mrpToast.mrp ? ` (${price(mrpToast.price, settings.currency, locale)})` : ''}`,
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {policy.favourites && (
          <button
            className={'favourite ' + (saved ? 'selected' : '')}
            aria-pressed={saved}
            aria-label={saved ? t('Remove from favourites', 'पसंदीदा से हटाएं') : t('Add to favourites', 'पसंदीदा में जोड़ें')}
            onClick={() => { haptic(saved ? 'selection' : 'light'); onFavourite(product._id); }}
          >
            <motion.span
              className="inline-flex"
              animate={motionEnabled ? { scale: saved ? [1, 1.28, 1] : 1 } : undefined}
              transition={MOTION_SPRINGS.badge}
              key={saved ? 'saved' : 'unsaved'}
            >
              <AppHeartIcon filled={saved} size={17}/>
            </motion.span>
          </button>
        )}
      </div>
      <div className="retail-card-info flex min-w-0 flex-1 flex-col gap-1 p-2 sm:px-2.5">
        {(product.brand || size || variantCountText) && <div className="retail-card-byline flex min-w-0 items-center justify-between gap-1">
          <span className="store-card-brand min-w-0 truncate" title={product.brand || undefined}>{product.brand}</span>
          <span className="flex shrink-0 items-center gap-1">
            {variantCountText && <span className="retail-card-variant-badge">{variantCountText}</span>}
            {size && <span>{size}</span>}
          </span>
        </div>}
        <h3 className="showroom-card-title" title={name}>
          <Title
            className="store-card-title"
            {...(native ? { type: 'button' } : { href: '/products/' + product._id, role: 'button' })}
            aria-haspopup="dialog"
            aria-label={(compact ? t('Product details', 'उत्पाद विवरण') : t('View details', 'विवरण देखें')) + ' · ' + name}
            onClick={event => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              if (!native) event.preventDefault();
              onOpen(product, mediaRef.current?.getBoundingClientRect?.() || null);
            }}
            onKeyDown={event => {
              if (!native && event.key === ' ') event.preventDefault();
            }}
            onKeyUp={event => {
              if (!native && event.key === ' ') event.currentTarget.click();
            }}
          >
            {name}
          </Title>
        </h3>
        {quote && <div className="retail-card-price">
          <div className="card-price">
            <RetailPrice quote={quote} currency={settings.currency} locale={locale} animated={motionEnabled} showSavings />
          </div>
        </div>}
        {(addButton || narration) && <div className="retail-card-actions mt-auto flex min-w-0 items-center gap-1.5 pt-1">
          {addButton}
          {narration && (
            <button
              type="button"
              className="retail-voice-action grid shrink-0 place-items-center rounded-md transition-colors motion-reduce:transition-none"
              title={t('Read product information', 'उत्पाद की जानकारी सुनें')}
              aria-label={t('Read product information', 'उत्पाद की जानकारी सुनें') + ' · ' + name}
              onClick={() => onSpeak(product)}
            >
              <Volume2 size={13} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
        </div>}
      </div>
    </article>
  );
}, (prev, next) => (
  prev.product === next.product
  && prev.categories === next.categories
  && prev.settings === next.settings
  && prev.locale === next.locale
  && prev.collection === next.collection
  && prev.paused === next.paused
  && prev.compact === next.compact
  && prev.priority === next.priority
  && Boolean(prev.onQuickAdd) === Boolean(next.onQuickAdd)
  && prev.quality?.resolved === next.quality?.resolved
  && prev.favourites?.includes(prev.product?._id) === next.favourites?.includes(next.product?._id)
));
