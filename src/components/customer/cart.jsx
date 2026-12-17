import { indianMobile } from '../../../Shared/shopping.mjs';
import { effectiveStockVariant, priceLine, requiresVariantSelection } from '../../../Shared/pricing.mjs';
import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, TicketCheck, Trash2 } from 'lucide-react';
import { AppBillsIcon } from './app-icons.jsx';
import { api, imageFor, price, qty, send } from '../../services/api.js';
import { message, useKiosk } from '../../store/kiosk.js';
import { Dialog, Empty, Field } from '../ui/index.jsx';
import { RetailPrice } from './retail-price.jsx';
import { StoreAmount, StoreShimmer } from './storefront-visuals.jsx';
import { requestBillsHeaders } from './bills.jsx';
import { useAppMotion } from './app-motion.jsx';
import { availableForUnit, displayUnit, effectiveUnitPolicy, localName, photoVariant, phrase, wholeUnit } from '../../utils/kiosk.js';

export function Cart({ onClose, settings, locale, customer, onIssued, activePass, motionEnabled = true }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const { haptic } = useAppMotion();
  const queryClient = useQueryClient();
  const { cart, quantity, finishPass } = useKiosk();
  const [contactOpen, setContactOpen] = useState(false);
  const [contact, setContact] = useState({});
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const policy = settings.experience;
  const animation = motionEnabled && policy.animations;
  const ids = useMemo(() => [...new Set(cart.map(item => item.product._id))].sort().join(','), [cart]);
  const latest = useQuery({
    queryKey: ['catalog', 'bag-prices', ids],
    enabled: !!ids,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => Object.fromEntries(await Promise.all(ids.split(',').map(async id => [id, await api('/catalog/products/' + id).catch(() => null)]))),
  });
  const showPrices = policy.prices && cart.every(item => Number.isInteger(item.product.price));
  const current = item => latest.data?.[item.product._id] || item.product;
  const itemQuote = item => {
    const row = current(item);
    const target = Number.isInteger(row.price) ? row : item.product;
    return priceLine(target, item.variant, item.quantity, settings.taxEnabled ? target.tax : 0, 0, target.pricingDay, {
      sellUnit: item.sellUnit || '',
      unitQuantity: item.quantity,
      policy: effectiveUnitPolicy(target, settings),
    });
  };
  const totals = showPrices
    ? cart.reduce((sum, item) => {
        const row = itemQuote(item);
        return {
          original: sum.original + row.original,
          savings: sum.savings + row.savings,
          total: sum.total + row.total,
          gst: sum.gst + row.gst,
          baseUnits: sum.baseUnits + row.baseQuantity,
        };
      }, { original: 0, savings: 0, total: 0, gst: 0, baseUnits: 0 })
    : null;
  const name = contact.name ?? '';
  const mobile = contact.mobile ?? '';
  const mobileRequired = policy.requireGuestMobile;
  const requestItems = () => cart.map(({ product, variant, sellUnit, quantity }) => ({
    product: product._id, variant, sellUnit: sellUnit || '', quantity,
  }));
  const createPass = async () => {
    if (submitting.current || !cart.length) return;
    const version = useKiosk.getState().sessionVersion;
    const number = customer ? '' : indianMobile(mobile);
    if (!customer && (number === null || (mobileRequired && !number))) {
      setError(t('Enter a valid Indian mobile number.', 'सही भारतीय मोबाइल नंबर दर्ज करें।'));
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await send('/catalog/requests', {
        items: requestItems(),
        ...(!customer ? { contact: { name: name.trim(), mobile: number } } : {}),
      });
      if (version !== useKiosk.getState().sessionVersion) return;
      finishPass({ ...result, owner: customer?.mobileVerified ? 'verified' : customer ? 'current' : 'guest',
        displayContact: customer ? { name: customer.name } : { name: name.trim(), mobile: number } }, cart);
      haptic('success');
      message(t('Shopping request created', 'खरीदारी अनुरोध बन गया'), result.qr ? 'qr-created' : 'success');
      onIssued();
    } catch (error) {
      if (version === useKiosk.getState().sessionVersion) setError(error.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const appendToActivePass = async () => {
    if (!activePass || submitting.current || !cart.length) return;
    submitting.current = true;
    const version = useKiosk.getState().sessionVersion;
    setBusy(true);
    setError('');
    try {
      const updated = await api('/catalog/requests/' + encodeURIComponent(activePass.code) + '/items', {
        method: 'PATCH',
        headers: requestBillsHeaders(activePass),
        body: { items: requestItems() },
      });
      if (version !== useKiosk.getState().sessionVersion) return;
      finishPass({ ...activePass, ...updated }, cart);
      haptic('success');
      await queryClient.invalidateQueries({ queryKey: ['catalog', 'ticket', activePass.code] });
      message(t('Items added to pass ' + activePass.code, 'सामान पास ' + activePass.code + ' में जोड़ दिया गया'), 'qr-created');
      onIssued();
    } catch (err) {
      if (version === useKiosk.getState().sessionVersion) setError(err.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const showContact = contactOpen && !customer;
  return (
    <Dialog fullscreenMobile backLabel={showContact ? t('Back to bag', 'बैग पर लौटें') : t('Back', 'वापस')} subtitle={!showContact && cart.length ? `${cart.length} ${t(cart.length === 1 ? 'item' : 'items', 'उत्पाद')}` : showContact ? t('For your counter billing pass', 'काउंटर बिलिंग पास के लिए') : ''} fixedHeader dismissible={!showContact} title={showContact ? t('Customer details', 'ग्राहक की जानकारी') : t('Your shopping bag', 'आपका खरीदारी बैग')} onClose={() => { if (showContact) { setContactOpen(false); setError(''); } else onClose(); }}>
      {showContact ? (
        <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void createPass(); }} aria-busy={busy}>
          {busy && <StoreShimmer className="h-1 w-full"/>}
          <div className="grid gap-3.5 rounded-2xl border border-line bg-soft/45 p-4">
            <p className="text-xs leading-relaxed text-muted">
              {t('Share your name and mobile number to receive your instant counter Billing Pass QR and keep bill history together.', 'त्वरित काउंटर बिलिंग पास QR और बिल रिकॉर्ड के लिए अपना नाम व मोबाइल नंबर दर्ज करें।')}
            </p>
            <Field placeholder={t("Enter your full name", "अपना पूरा नाम लिखें")} label={t('Customer full name', 'ग्राहक का पूरा नाम')} autoComplete="name" required={policy.requireCustomerName} minLength={2} maxLength={120} value={name} onChange={e => setContact(row => ({ ...row, name: e.target.value }))} />
            <Field placeholder={t("Enter 10-digit mobile number", "10 अंकों का मोबाइल नंबर लिखें")} label={mobileRequired ? t('Mobile number', 'मोबाइल नंबर') : t('Mobile number (optional)', 'मोबाइल नंबर (वैकल्पिक)')} type="tel" inputMode="tel" autoComplete="tel-national" required={mobileRequired} maxLength={25} value={mobile} onChange={e => setContact(row => ({ ...row, mobile: e.target.value }))} />
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="dialog-actions">
            <button className="secondary w-full justify-center sm:w-auto" type="button" disabled={busy} onClick={() => { setContactOpen(false); setError(''); }}>{t('Back to bag', 'बैग पर लौटें')}</button>
            <button className="primary w-full justify-center sm:w-auto" disabled={busy}>{busy ? t('Creating…', 'बन रहा है…') : t('Create pass', 'पास बनाएं')}</button>
          </div>
        </form>
      ) : cart.length ? (
        <div className="grid gap-4">
          <div className="cart-list">
            <AnimatePresence initial={false}>
              {cart.map(item => {
                const product = current(item);
                const quote = itemQuote(item);
                const unitObj = item.sellUnit ? (product.sellingUnits || []).find(u => u.key === item.sellUnit) : null;
                const unitAvail = availableForUnit(product, item.variant, item.sellUnit || '');
                const stockKey = effectiveStockVariant(product, item.variant);
                const usedBaseOther = cart
                  .filter(other => other.key !== item.key && other.product._id === item.product._id && effectiveStockVariant(product, other.variant) === stockKey)
                  .reduce((sum, other) => sum + itemQuote(other).baseQuantity, 0);
                let baseAvailable = product.stock?.[stockKey || 'base'] || 0;
                if (!item.variant && !requiresVariantSelection(product) && baseAvailable <= 0 && (product?.available || 0) > 0) {
                  baseAvailable = product.available;
                }
                const remainingBase = Math.max(0, baseAvailable - usedBaseOther);
                const maxSellByBase = product.sealedPackTracking
                  ? unitAvail
                  : Math.min(unitAvail, unitObj ? Math.floor((remainingBase * 1000) / unitObj.conversion / 1000) * 1000 : remainingBase);
                const stepName = unitObj ? unitObj.name : product.unit;
                const step = wholeUnit(stepName) ? 1000 : Math.min(item.quantity, 1000);
                const variantObj = (product.variants || []).find(v => v.key === item.variant);
                const thumbSrc = variantObj?.images?.[0] || imageFor(product);
                const unitText = unitObj ? `${unitObj.name} (${(quote?.baseQuantity || item.quantity) / 1000} ${displayUnit(product.unit, locale)})` : displayUnit(product.unit, locale);
                const unitSubtitle = [
                  variantObj?.name || item.variantName || item.variant,
                  unitText,
                ].filter(Boolean).join(' · ');
                return (
                  <motion.div
                    layout={policy.animations}
                    initial={policy.animations ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={policy.animations ? { opacity: 0, height: 0, overflow: 'hidden' } : undefined}
                    transition={{ duration: 0.18 }}
                    className="cart-row"
                    key={item.key}
                  >
                    <div className="cart-item">
                      <img className="cart-thumb" src={photoVariant(thumbSrc, 320)} loading="lazy" alt="" />
                      <div>
                        <strong>{localName(product, locale)}</strong>
                        <small>{unitSubtitle}</small>
                        {quote?.batchSplits?.length > 1 && (
                          <small className="block text-[11px] font-medium text-accent-text">
                            {quote.batchSplits.map(s => `${qty(s.sellQuantity)} × ${price(s.price, settings.currency, locale)}`).join(' + ')}
                          </small>
                        )}
                        {quote?.appliedOffer && <small className="text-accent font-semibold">{quote.appliedOffer}</small>}
                      </div>
                    </div>
                    <div className="stepper">
                      <button aria-label={t('Decrease quantity', 'मात्रा घटाएं')} disabled={busy} onClick={() => quantity(item.key, item.quantity - step)}><Minus size={14} /></button>
                      <StoreAmount value={qty(item.quantity)} enabled={animation}/>
                      <button aria-label={t('Increase quantity', 'मात्रा बढ़ाएं')} disabled={busy || item.quantity >= maxSellByBase} onClick={() => quantity(item.key, Math.min(item.quantity + step, maxSellByBase))}><Plus size={14} /></button>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      {showPrices && <RetailPrice compact quote={quote} currency={settings.currency} locale={locale} animated={animation} />}
                      <button type="button" className="cart-remove-btn icon-button danger size-8 !min-h-8 !min-w-8 !border-0 !bg-transparent shadow-none" aria-label={t('Remove item', 'सामान हटाएं')} title={t('Remove', 'हटाएं')} disabled={busy} onClick={() => quantity(item.key, 0)}>
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
          {totals && (
            <motion.dl
              key={totals.total}
              initial={animation ? { scale: 0.99 } : false}
              animate={{ scale: 1 }}
              transition={{ duration: 0.16 }}
              className="grid gap-1 rounded-xl bg-soft p-3 text-sm"
            >
              {!!totals.savings && (
                <>
                  <div className="flex justify-between"><dt>{t('Original total MRP', 'मूल कुल एमआरपी')}</dt><dd>{price(totals.original, settings.currency, locale)}</dd></div>
                  <div className="flex justify-between font-semibold text-accent"><dt>{t('Total savings', 'कुल बचत')}</dt><dd>{price(totals.savings, settings.currency, locale)}</dd></div>
                </>
              )}
              {!!totals.gst && <div className="flex justify-between"><dt>GST</dt><dd>{price(totals.gst, settings.currency, locale)}</dd></div>}
              <div className="flex justify-between font-semibold"><dt>{t('Estimated total', 'अनुमानित कुल')}</dt><dd><StoreAmount value={price(totals.total, settings.currency, locale)} enabled={animation}/></dd></div>
            </motion.dl>
          )}
          {error && <p role="alert" className="form-error">{error}</p>}
          {activePass ? (
            <div className="grid gap-2">
              <button className="primary store-cart-checkout" type="button" disabled={busy} onClick={appendToActivePass}>
                <TicketCheck size={17} />
                {busy
                  ? t('Updating billing pass…', 'बिलिंग पास अपडेट हो रहा है…')
                  : t('Add to active pass · ' + activePass.code, 'सक्रिय पास में जोड़ें · ' + activePass.code)}
                <ArrowRight size={17} />
              </button>
            </div>
          ) : (
            <button className="primary store-cart-checkout" type="button" disabled={busy}
              onClick={() => customer ? void createPass() : setContactOpen(true)}>
              <AppBillsIcon size={17} />
              {busy ? t('Creating…', 'बन रहा है…') : t(policy.qrCheckout ? 'Create Billing Pass' : 'Generate shopping request', policy.qrCheckout ? 'बिलिंग पास बनाएं' : 'खरीदारी अनुरोध बनाएं')}
              {totals && settings.experience.prices ? ` · ${price(totals.total, settings.currency, locale)}` : ''}
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      ) : (
        <Empty title={t('Your bag is empty', 'आपका बैग खाली है')} />
      )}
    </Dialog>
  );
}
