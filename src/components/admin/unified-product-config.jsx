import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Boxes,
  Check,
  ChevronDown,
  Copy,
  ImagePlus,
  Layers,
  Lock,
  Package,
  Palette,
  Percent,
  Plus,
  Ruler,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { moneyNumber, paise, price, qty } from '../../services/api.js';
import { Field, Select } from '../ui/index.jsx';
import { AdminModuleTile } from './admin-icons.jsx';
import { PhotoInput } from './shared.jsx';
import { createDefaultVariant, makeVariantKey } from './product-variants-editor.jsx';
import { QuantityPricingPanel, SellingUnitsPanel } from './unit-pricing-section.jsx';
import { VARIANT_TYPES, variantSkuPrefix } from '../../../Shared/pricing.mjs';
import { resolveShadeColor, shadePresets } from '../../utils/shade-colors.js';
import { lookupCatalogueSwatch } from '../../utils/makeup-swatches.js';

const SIZE_PRESETS = ['50 ml', '100 ml', '200 ml', '250 ml', '400 ml', '500 ml', '1 L', '50 g', '100 g', '250 g', '500 g', '1 kg', 'Small', 'Medium', 'Large'];
const CUSTOM_VARIANT_TYPES = [
  ['model', 'Model (editions, versions)'],
  ['character', 'Character / Figure'],
  ['fragrance', 'Fragrance / Scent'],
  ['material', 'Material'],
  ['pattern', 'Pattern'],
  ['finish', 'Finish'],
  ['flavour', 'Flavour'],
  ['shape', 'Shape'],
  ['style', 'Style'],
  ['custom', 'Custom option name…'],
];
const DISPLAY_TYPES = [
  ['image', 'Photo thumbnail'],
  ['color', 'Colour swatch'],
  ['size', 'Size chip'],
  ['text', 'Text chip'],
  ['dropdown', 'Dropdown'],
];

function SubAccordion({ id, icon, module = 'products', title, description, summary, open, onToggle, badgeTone = 'neutral', children }) {
  return (
    <details
      id={`upc-${id}`}
      className="min-w-0 overflow-hidden rounded-xl border border-line bg-card/85 transition-colors open:border-accent/45"
      open={open}
      onToggle={e => onToggle(e.currentTarget.open)}
    >
      <summary className="flex min-w-0 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 select-none">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
          <AdminModuleTile module={module} icon={icon} size={15} className="size-8 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-sm text-ink">{title}</strong>
            <span className="block truncate text-[11px] text-muted">{description}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {summary && (
            <span
              className={
                'rounded-full px-2 py-0.5 text-[11px] font-semibold ' +
                (badgeTone === 'active'
                  ? 'bg-tint text-accent-text'
                  : 'bg-soft text-muted')
              }
            >
              {summary}
            </span>
          )}
          <ChevronDown size={15} className={'shrink-0 text-muted transition-transform ' + (open ? 'rotate-180' : '')} />
        </div>
      </summary>
      <div className="grid min-w-0 gap-3 border-t border-line p-3">{children}</div>
    </details>
  );
}

export function UnifiedProductConfiguration({
  isEdit,
  currency,
  parentSku,
  parentPrice,
  parentMrp,
  parentImages,
  parentBaseStock = 0,
  threshold = 5000,
  baseUnit = 'piece',
  baseSizeLabel,
  onBaseUnitChange,
  singlePurchaseCost,
  openingLoose,
  details,
  shadeTypeHints,
  variantsEnabled,
  onVariantsEnabled,
  variantType,
  onVariantType,
  sameVariantPrice,
  onSameVariantPrice,
  variantSpecificUnits,
  onVariantSpecificUnits,
  variantAttributes,
  onVariantAttributes,
  variantSelectionRequired,
  onVariantSelectionRequired,
  variants,
  onVariants,
  unitConfig,
  onUnitConfig,
  migrateParent,
  onMigrateParent,
  savedKeys = new Set(),
  expandedMain,
  onExpandedMain,
  openSections,
  onToggleSection,
  onOpenSection,
}) {
  const [disablePrompt, setDisablePrompt] = useState(false);
  const [overridePrompt, setOverridePrompt] = useState(false);
  const [extraPhotosOpen, setExtraPhotosOpen] = useState(null);
  const [customLabel, setCustomLabel] = useState(() =>
    variantType && !VARIANT_TYPES.includes(variantType.toLowerCase()) ? variantType : '',
  );

  const typeLower = String(variantType || 'design').toLowerCase();
  const isShade = typeLower === 'shade';
  const isSize = typeLower === 'size';
  const isPhotoType = ['design', 'model', 'character', 'colour'].includes(typeLower) || (!isShade && !isSize && !CUSTOM_VARIANT_TYPES.some(([k]) => k === typeLower));
  const activeVariants = variants.filter(v => !v.archived && v.active !== false);
  const totalVariantStock = activeVariants.reduce((sum, v) => sum + (Number(v.openingQty) > 0 ? Number(v.openingQty) : 0), 0);
  const parentQty = qty(parentBaseStock || 0);
  const remainingParent = Math.max(0, Number((parentQty - totalVariantStock).toFixed(3)));
  const prefix = variantSkuPrefix(variantType || 'design');
  const hasMultiAttr = variantAttributes.length >= 2;

  const updateAt = (index, patch) => {
    onVariants(variants.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const addVariant = (targetType, patch = {}) => {
    if (!variantsEnabled) onVariantsEnabled(true);
    if (variantType !== targetType) onVariantType(targetType);
    const created = createDefaultVariant(variants.length, targetType, patch);
    if (variantSpecificUnits) created.allowedUnitKeys = [];
    if (hasMultiAttr) {
      created.attributes = variantAttributes.map(a => ({ name: a.name, value: '' }));
    }
    onVariants([...variants, created]);
  };

  const duplicateVariant = (index) => {
    const src = variants[index];
    const clone = {
      ...src,
      key: makeVariantKey(),
      sku: '',
      barcode: '',
      name: src.name ? `${src.name} Copy` : '',
      openingQty: '',
      isDefault: false,
      archived: false,
      active: true,
    };
    const copy = [...variants];
    copy.splice(index + 1, 0, clone);
    onVariants(copy);
  };

  const moveAt = (index, delta) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= variants.length) return;
    const copy = [...variants];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    onVariants(copy);
  };

  const removeAt = (index) => {
    const item = variants[index];
    if (savedKeys.has(item.key) && !window.confirm(`Remove ${item.name || 'this saved variant'} when you save this product?`)) return;
    onVariants(variants.filter((_, i) => i !== index));
  };

  const requestDisableVariants = () => {
    const hasSavedOrStock = variants.some(v => savedKeys.has(v.key) || Number(v.openingQty) > 0);
    if (hasSavedOrStock) {
      setDisablePrompt(true);
      return;
    }
    onVariantsEnabled(false);
    setDisablePrompt(false);
  };

  const handleSamePriceToggle = (checked) => {
    if (checked && variants.some(v => v.price !== '' && v.price !== undefined)) {
      setOverridePrompt(true);
      return;
    }
    onSameVariantPrice(checked);
    setOverridePrompt(false);
  };

  const toggleParentPhotoIntoDesigns = (src) => {
    if (!variantsEnabled) onVariantsEnabled(true);
    if (variantType !== 'design' && !isPhotoType) onVariantType('design');
    const existingIdx = variants.findIndex(v => v.images?.includes(src));
    if (existingIdx >= 0) {
      const target = variants[existingIdx];
      if ((target.images?.length || 0) <= 1 && !savedKeys.has(target.key)) {
        onVariants(variants.filter((_, i) => i !== existingIdx));
      } else {
        updateAt(existingIdx, { images: target.images.filter(p => p !== src) });
      }
      return;
    }
    addVariant('design', { images: [src] });
  };

  const toggleMultiAttrMode = (enable) => {
    if (enable) {
      if (!variantsEnabled) onVariantsEnabled(true);
      const nextAttrs = variantAttributes.length >= 2
        ? variantAttributes
        : [
            { name: isShade ? 'Shade' : 'Design', displayType: isShade ? 'color' : 'image' },
            { name: 'Size', displayType: 'size' },
          ];
      onVariantAttributes(nextAttrs);
      if (variants.length > 0) {
        onVariants(variants.map(v => ({
          ...v,
          attributes: v.attributes?.length
            ? v.attributes
            : [
                { name: nextAttrs[0].name, value: v.name || '' },
                { name: nextAttrs[1].name, value: v.size || 'Standard' },
              ],
        })));
      }
    } else {
      onVariantAttributes([]);
    }
  };

  const unitCount = unitConfig.multiUnitEnabled ? unitConfig.sellingUnits.length : 0;
  const offerCount = unitConfig.quantityOffersEnabled ? unitConfig.quantityRules.filter(r => r.active !== false).length : 0;
  const summaryPills = [
    variantsEnabled && activeVariants.length
      ? `${activeVariants.length} ${isShade ? 'shade' : isSize ? 'size' : 'variant'}${activeVariants.length === 1 ? '' : 's'}`
      : '',
    unitCount ? `${unitCount} unit${unitCount === 1 ? '' : 's'}` : '',
    offerCount ? `${offerCount} offer${offerCount === 1 ? '' : 's'}` : '',
    variantsEnabled && totalVariantStock > 0 ? `${Number(totalVariantStock.toFixed(3))} ${baseUnit}s` : '',
  ].filter(Boolean);

  const photoDesignCount = variantsEnabled && isPhotoType ? activeVariants.length : 0;
  const shadeCount = variantsEnabled && isShade ? activeVariants.length : 0;
  const sizeCount = variantsEnabled && isSize ? activeVariants.length : 0;
  const customCount = variantsEnabled && !isShade && !isSize && (!isPhotoType || hasMultiAttr) ? activeVariants.length : 0;

  return (
    <details
      id="unified-product-config"
      className="admin-form-section min-w-0"
      open={expandedMain}
      onToggle={e => onExpandedMain(e.currentTarget.open)}
    >
      <summary className="min-w-0">
        <span className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
          <AdminModuleTile module="products" icon={Layers} size={15} className="size-7 shrink-0 rounded-lg" />
          <span className="min-w-0 flex-1">
            <strong className="block truncate text-sm text-ink">Product Variants, Units &amp; Pricing</strong>
            <span className="block truncate text-[11px] font-normal text-muted">
              Configure designs, shades, sizes, selling units and quantity offers.
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {summaryPills.slice(0, 3).map(pill => (
            <span key={pill} className="hidden rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-text sm:inline-flex">
              {pill}
            </span>
          ))}
          <ChevronDown size={17} />
        </span>
      </summary>

      <div className="admin-form-section-body grid min-w-0 gap-3">
        <div className="grid gap-2 rounded-xl border border-line bg-soft/65 p-3">
          <p className="text-xs font-semibold text-ink">What do you want to configure?</p>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['photo-designs', 'Different photos are designs', () => { onVariantType('design'); if (!variantsEnabled) onVariantsEnabled(true); onOpenSection('photo-designs'); }],
              ['shades-colours', 'Shades or colours', () => { onVariantType('shade'); if (!variantsEnabled) onVariantsEnabled(true); onOpenSection('shades-colours'); }],
              ['size-variants', 'Multiple sizes', () => { onVariantType('size'); if (!variantsEnabled) onVariantsEnabled(true); onOpenSection('size-variants'); }],
              ['custom-variants', 'Other / custom options', () => { if (!variantsEnabled) onVariantsEnabled(true); onOpenSection('custom-variants'); }],
              ['selling-units', 'Packets / boxes (selling units)', () => onOpenSection('selling-units')],
              ['quantity-pricing', 'Quantity offers', () => onOpenSection('quantity-pricing')],
            ].map(([key, text, handler]) => (
              <button
                key={key}
                type="button"
                onClick={handler}
                className={
                  'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ' +
                  (openSections[key]
                    ? 'border-accent bg-tint text-accent-text'
                    : 'border-line bg-card text-ink hover:border-accent/50')
                }
              >
                {text}
              </button>
            ))}
          </div>
        </div>

        {disablePrompt && (
          <div className="grid gap-2 rounded-xl border border-danger/45 bg-danger/10 p-3 text-xs" role="alert">
            <p className="font-semibold text-ink">
              Disabling variants hides {variants.length} saved item(s) from the customer selector, while preserving stock and sales records safely in history. Continue?
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="secondary min-h-8 px-3 text-xs" onClick={() => setDisablePrompt(false)}>
                Keep variants enabled
              </button>
              <button
                type="button"
                className="primary min-h-8 px-3 text-xs"
                onClick={() => {
                  onVariantsEnabled(false);
                  setDisablePrompt(false);
                }}
              >
                Disable selector (preserve data)
              </button>
            </div>
          </div>
        )}

        {/* 1. Photo / Design Variants */}
        <SubAccordion
          id="photo-designs"
          icon={ImagePlus}
          module="products"
          title="Photo / Design Variants"
          description="Let customers tap photos to select exact designs or models"
          summary={photoDesignCount ? `${photoDesignCount} design${photoDesignCount === 1 ? '' : 's'}` : undefined}
          badgeTone={photoDesignCount ? 'active' : 'neutral'}
          open={Boolean(openSections['photo-designs'])}
          onToggle={open => onToggleSection('photo-designs', open)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft p-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={variantsEnabled && isPhotoType}
                onChange={e => {
                  if (e.target.checked) {
                    if (!isPhotoType) onVariantType('design');
                    onVariantsEnabled(true);
                  } else {
                    requestDisableVariants();
                  }
                }}
              />
              <span>Different designs / models in product photos</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={sameVariantPrice}
                onChange={e => handleSamePriceToggle(e.target.checked)}
              />
              <span>Same price for all designs</span>
            </label>
          </div>

          {overridePrompt && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs">
              <span>Use main product price (₹{parentPrice || '0'}) for all designs? Saved custom prices will be hidden.</span>
              <div className="flex gap-2">
                <button type="button" className="secondary min-h-7 px-2.5 text-xs" onClick={() => setOverridePrompt(false)}>Keep custom prices</button>
                <button type="button" className="primary min-h-7 px-2.5 text-xs" onClick={() => { onSameVariantPrice(true); setOverridePrompt(false); }}>Apply main price</button>
              </div>
            </div>
          )}

          {sameVariantPrice && parentPrice !== '' && (
            <p className="text-xs text-muted">
              All designs inherit selling price <strong>₹{parentPrice}</strong>{parentMrp ? ` (MRP ₹${parentMrp})` : ''}.
            </p>
          )}

          {variantsEnabled && isPhotoType && (
            <>
              {parentImages.length > 0 && (
                <div className="grid gap-1.5 rounded-xl border border-line bg-soft/60 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">Select from uploaded photos (click to toggle as design)</span>
                    <button type="button" className="secondary min-h-7 px-2.5 text-xs" onClick={() => addVariant('design')}>
                      <Plus size={13} /> Add design
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {parentImages.map(src => {
                      const used = variants.some(v => v.images?.includes(src));
                      return (
                        <button
                          key={src}
                          type="button"
                          onClick={() => toggleParentPhotoIntoDesigns(src)}
                          className={'relative size-12 overflow-hidden rounded-lg border bg-white p-0.5 transition-all ' + (used ? 'border-accent ring-2 ring-accent/35' : 'border-line opacity-80 hover:opacity-100')}
                          title={used ? 'Assigned to a design (click to unassign)' : 'Use photo as a design'}
                        >
                          <img src={src} alt="" className="size-full object-contain" />
                          {used && (
                            <span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-accent text-accent-ink">
                              <Check size={10} strokeWidth={3} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!parentImages.length && (
                <div className="flex justify-end">
                  <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => addVariant('design')}>
                    <Plus size={14} /> Add design
                  </button>
                </div>
              )}

              <div className="grid gap-2.5">
                {variants.map((item, index) => {
                  const primaryImg = item.images?.[0] || '';
                  const drawerOpen = extraPhotosOpen === item.key;
                  const effPrice = sameVariantPrice
                    ? (parentPrice !== '' ? paise(parentPrice) : undefined)
                    : (item.price !== '' && item.price !== undefined ? Number(item.price) : (parentPrice !== '' ? paise(parentPrice) : undefined));
                  const effMrp = sameVariantPrice
                    ? (parentMrp !== '' ? paise(parentMrp) : 0)
                    : (item.mrp !== '' && item.mrp !== undefined ? Number(item.mrp) : (parentMrp !== '' ? paise(parentMrp) : 0));
                  const effectiveRowMrp = effMrp > 0 && effPrice !== undefined && effMrp > effPrice
                    ? effMrp
                    : (!sameVariantPrice && parentMrp !== '' && parentPrice !== '' && paise(parentMrp) > paise(parentPrice) && effPrice > 0
                      ? Math.round((effPrice * paise(parentMrp)) / paise(parentPrice))
                      : 0);
                  const computedDiscountPct = effectiveRowMrp > 0 && effPrice !== undefined && effectiveRowMrp > effPrice
                    ? Math.round(((effectiveRowMrp - effPrice) * 10000) / effectiveRowMrp) / 100
                    : '';
                  const computedSavings = effectiveRowMrp > 0 && effPrice !== undefined && effectiveRowMrp > effPrice
                    ? effectiveRowMrp - effPrice
                    : 0;
                  return (
                    <article key={item.key} className={'grid gap-2 rounded-xl border p-2.5 ' + (item.archived ? 'border-line/60 bg-soft/35 opacity-70' : 'border-line bg-soft/55')}>
                      <div className="flex flex-wrap items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => setExtraPhotosOpen(drawerOpen ? null : item.key)}
                          className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white p-0.5 text-muted hover:border-accent"
                          title="Upload or capture design photo"
                        >
                          {primaryImg ? <img src={primaryImg} alt={item.name || ''} className="size-full object-contain" /> : <ImagePlus size={18} />}
                          {(item.images?.length || 0) > 1 && (
                            <span className="absolute right-0.5 bottom-0.5 rounded bg-black/75 px-1 text-[10px] font-bold text-white">+{item.images.length - 1}</span>
                          )}
                        </button>
                        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                          <Field
                            label="Design name"
                            required
                            placeholder={`Design ${String(index + 1).padStart(2, '0')}`}
                            value={item.name}
                            onChange={e => updateAt(index, { name: e.target.value })}
                          />
                          {!sameVariantPrice && (
                            <>
                              <Field
                                label={`MRP ₹${parentMrp ? ` (${parentMrp})` : ''}`}
                                type="number"
                                step=".01"
                                min="0"
                                placeholder={parentMrp || '599'}
                                value={item.mrp === '' || item.mrp === undefined ? '' : moneyNumber(item.mrp)}
                                onChange={e => updateAt(index, { mrp: e.target.value === '' ? '' : paise(e.target.value) })}
                              />
                              <Field
                                label={`Selling price ₹${parentPrice ? ` (${parentPrice})` : ''}`}
                                type="number"
                                step=".01"
                                min="0"
                                placeholder={parentPrice || '199'}
                                value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)}
                                onChange={e => updateAt(index, { price: e.target.value === '' ? '' : paise(e.target.value) })}
                              />
                              <Field
                                label="Discount %"
                                type="number"
                                step=".01"
                                min="0"
                                max="100"
                                placeholder="0"
                                value={computedDiscountPct}
                                onChange={e => {
                                  const raw = e.target.value;
                                  if (raw === '') return;
                                  const pct = Math.max(0, Math.min(100, Number(raw)));
                                  const baseMrpPaise = (item.mrp !== '' && item.mrp !== undefined ? Number(item.mrp) : 0) || (parentMrp !== '' ? paise(parentMrp) : 0);
                                  if (baseMrpPaise > 0) {
                                    const nextSell = Math.round(baseMrpPaise - (baseMrpPaise * pct) / 100);
                                    updateAt(index, {
                                      ...(item.mrp === '' || item.mrp === undefined ? { mrp: baseMrpPaise } : {}),
                                      price: nextSell,
                                    });
                                  }
                                }}
                              />
                            </>
                          )}
                          <Field
                            label={`Stock qty (${baseUnit})`}
                            type="number"
                            min="0"
                            step=".001"
                            placeholder="0"
                            value={item.openingQty ?? ''}
                            onChange={e => updateAt(index, { openingQty: e.target.value })}
                          />
                        </div>
                        <button
                          type="button"
                          className="icon-button danger mt-1 size-8 shrink-0"
                          title="Delete"
                          aria-label="Delete"
                          onClick={() => removeAt(index)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" className="text-button min-h-7 text-xs" onClick={() => setExtraPhotosOpen(drawerOpen ? null : item.key)}>
                            <ImagePlus size={13} /> {drawerOpen ? 'Hide photos' : primaryImg ? 'Add another photo of this design' : 'Upload / capture photo'}
                          </button>
                          {computedSavings > 0 && (
                            <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-text">
                              {Math.round(computedDiscountPct)}% OFF · Save ₹{moneyNumber(computedSavings)}
                            </span>
                          )}
                        </div>
                        <details>
                          <summary className="cursor-pointer select-none text-[11px] text-muted hover:text-ink">Barcode &amp; SKU order</summary>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <Field
                              label="Barcode"
                              placeholder="Optional barcode"
                              value={item.barcode || ''}
                              onChange={e => updateAt(index, { barcode: e.target.value })}
                            />
                            <div className="flex items-end gap-1">
                              <button type="button" className="icon-button size-8" disabled={index === 0} onClick={() => moveAt(index, -1)}><ArrowUp size={13} /></button>
                              <button type="button" className="icon-button size-8" disabled={index === variants.length - 1} onClick={() => moveAt(index, 1)}><ArrowDown size={13} /></button>
                              <span className="inline-flex items-center gap-1 rounded bg-card px-1.5 py-1 text-[10px] font-mono text-muted">
                                <Lock size={10} /> {item.sku || `${parentSku || 'SGS-XXX'}-${prefix}${String(index + 1).padStart(2, '0')}`}
                              </span>
                            </div>
                          </div>
                        </details>
                      </div>
                      {drawerOpen && (
                        <div className="rounded-xl border border-line bg-card p-2">
                          <PhotoInput multiple limit={10} images={item.images || []} onChange={nextImgs => updateAt(index, { images: nextImgs })} />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </SubAccordion>

        {/* 2. Shades & Colours */}
        <SubAccordion
          id="shades-colours"
          icon={Palette}
          module="products"
          title="Shades & Colours"
          description="Lipstick, foundation & cosmetic shade swatches with hex colours"
          summary={shadeCount ? `${shadeCount} shade${shadeCount === 1 ? '' : 's'}` : undefined}
          badgeTone={shadeCount ? 'active' : 'neutral'}
          open={Boolean(openSections['shades-colours'])}
          onToggle={open => onToggleSection('shades-colours', open)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={variantsEnabled && isShade}
                onChange={e => {
                  if (e.target.checked) {
                    onVariantType('shade');
                    onVariantsEnabled(true);
                  } else requestDisableVariants();
                }}
              />
              <span>Product has cosmetic shades or colours</span>
            </label>
            <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => addVariant('shade')}>
              <Plus size={14} /> Add shade
            </button>
          </div>
          {variantsEnabled && isShade && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {shadePresets.map(([presetName]) => {
                  const presetColor = lookupCatalogueSwatch(presetName, details) || resolveShadeColor(presetName, shadeTypeHints);
                  const already = variants.some(v => v.name?.toLowerCase() === presetName.toLowerCase());
                  return (
                    <button
                      key={presetName}
                      type="button"
                      disabled={already}
                      onClick={() => addVariant('shade', { name: presetName, color: presetColor, matchShadeName: true })}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-soft px-2.5 py-1 text-xs font-medium text-ink hover:border-accent disabled:opacity-45"
                    >
                      <span className="size-3 rounded-full border border-black/15" style={{ background: presetColor }} />
                      <span>{presetName}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-2">
                {variants.map((item, index) => {
                  const catalogueColor = lookupCatalogueSwatch(item.name || '', details);
                  const resolvedColor = item.matchShadeName ? (catalogueColor || resolveShadeColor(item.name || '', shadeTypeHints)) : (item.color || '');
                  return (
                    <div key={item.key} className="grid gap-2 rounded-xl border border-line bg-soft/60 p-2.5">
                      <div className="flex flex-wrap items-end gap-2">
                        <input
                          type="color"
                          aria-label={`Color for ${item.name || index + 1}`}
                          className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-card p-1"
                          value={resolvedColor || '#e2e8f0'}
                          onChange={e => updateAt(index, { color: e.target.value, matchShadeName: false })}
                        />
                        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-4">
                          <Field label="Shade name" required placeholder="Warm-Sand" value={item.name} onChange={e => updateAt(index, { name: e.target.value, matchShadeName: true })} />
                          <Field label="Shade # / Finish" placeholder="01 / Matte" value={item.shadeNumber || ''} onChange={e => updateAt(index, { shadeNumber: e.target.value })} />
                          {!sameVariantPrice && (
                            <Field label="Price ₹" type="number" step=".01" min="0" placeholder={parentPrice || '299'} value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)} onChange={e => updateAt(index, { price: e.target.value === '' ? '' : paise(e.target.value) })} />
                          )}
                          <Field label="Stock qty" type="number" min="0" step=".001" placeholder="0" value={item.openingQty ?? ''} onChange={e => updateAt(index, { openingQty: e.target.value })} />
                        </div>
                        <button type="button" className="icon-button danger size-8" title="Delete shade" aria-label="Delete shade" onClick={() => removeAt(index)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </SubAccordion>

        {/* 3. Size Variants */}
        <SubAccordion
          id="size-variants"
          icon={Ruler}
          module="products"
          title="Size Variants"
          description="Distinct pack sizes (e.g., 100 ml vs 200 ml bottles, Small vs Large)"
          summary={sizeCount ? `${sizeCount} size${sizeCount === 1 ? '' : 's'}` : undefined}
          badgeTone={sizeCount ? 'active' : 'neutral'}
          open={Boolean(openSections['size-variants'])}
          onToggle={open => onToggleSection('size-variants', open)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={variantsEnabled && isSize}
                onChange={e => {
                  if (e.target.checked) {
                    onVariantType('size');
                    onVariantsEnabled(true);
                  } else requestDisableVariants();
                }}
              />
              <span>Product comes in multiple distinct sizes</span>
            </label>
            <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => addVariant('size')}>
              <Plus size={14} /> Add size / variant
            </button>
          </div>
          <p className="text-[11px] text-muted">
            Enter the same size group on multiple rows to sell different variants within that size. Give each row its own name, single-piece price and stock.
          </p>
          {variantsEnabled && isSize && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_PRESETS.map(presetLabel => {
                  const already = variants.some(v => v.name?.toLowerCase() === presetLabel.toLowerCase());
                  return (
                    <button
                      key={presetLabel}
                      type="button"
                      disabled={already}
                      onClick={() => addVariant('size', { name: presetLabel, size: presetLabel })}
                      className="rounded-full border border-line bg-soft px-2.5 py-1 text-xs font-medium text-ink hover:border-accent disabled:opacity-45"
                    >
                      {presetLabel}
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-2">
                {variants.map((item, index) => {
                  return (
                    <div key={item.key} className="grid gap-2 rounded-xl border border-line bg-soft/60 p-2.5 sm:grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto]">
                      <Field label="Size group" placeholder="Small, Medium, Large" maxLength={40} value={item.sizeGroup || ''} onChange={e => updateAt(index, { sizeGroup: e.target.value })} />
                      <Field label={item.sizeGroup?.trim() ? 'Variant name' : 'Size name'} required placeholder={item.sizeGroup?.trim() ? 'Jasmine, Rose, Aloe' : '200 ml / Large'} value={item.name} onChange={e => updateAt(index, item.sizeGroup?.trim() ? { name: e.target.value } : { name: e.target.value, size: e.target.value })} />
                      <Field label="Selling price ₹" type="number" step=".01" min="0" placeholder={parentPrice || '199'} value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)} onChange={e => updateAt(index, { price: e.target.value === '' ? '' : paise(e.target.value) })} />
                      <Field label="MRP ₹ (optional)" type="number" step=".01" min="0" placeholder={parentMrp || '249'} value={item.mrp === '' || item.mrp === undefined ? '' : moneyNumber(item.mrp)} onChange={e => updateAt(index, { mrp: e.target.value === '' ? '' : paise(e.target.value) })} />
                      <Field label="Stock qty" type="number" min="0" step=".001" placeholder="0" value={item.openingQty ?? ''} onChange={e => updateAt(index, { openingQty: e.target.value })} />
                      <button type="button" className="icon-button danger self-end size-9" title="Delete size" aria-label="Delete size" onClick={() => removeAt(index)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </SubAccordion>

        {/* 4. Other / Custom Variants & Multi-Attribute */}
        <SubAccordion
          id="custom-variants"
          icon={SlidersHorizontal}
          module="products"
          title="Other / Custom Variants"
          description="Model, Fragrance, Material, Flavour, or combined attributes (Design + Size)"
          summary={customCount ? `${customCount} option${customCount === 1 ? '' : 's'}` : undefined}
          badgeTone={customCount ? 'active' : 'neutral'}
          open={Boolean(openSections['custom-variants'])}
          onToggle={open => onToggleSection('custom-variants', open)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Option / Variant type">
              <Select
                value={CUSTOM_VARIANT_TYPES.some(([k]) => k === typeLower) ? typeLower : 'custom'}
                onChange={e => {
                  const val = e.target.value;
                  onVariantsEnabled(true);
                  onVariantType(val === 'custom' ? (customLabel || 'Style') : val);
                }}
              >
                {CUSTOM_VARIANT_TYPES.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </Select>
            </Field>
            {!CUSTOM_VARIANT_TYPES.slice(0, -1).some(([k]) => k === typeLower) && (
              <Field
                label="Custom option name"
                placeholder="Flavour, Edition, Style"
                value={customLabel}
                onChange={e => {
                  setCustomLabel(e.target.value);
                  onVariantType(e.target.value || 'custom');
                }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft p-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={hasMultiAttr}
                onChange={e => toggleMultiAttrMode(e.target.checked)}
              />
              <span>Combine multiple attributes (e.g., Design + Size or Shade + Finish)</span>
            </label>
            <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => addVariant(variantType || 'custom')}>
              <Plus size={14} /> Add option
            </button>
          </div>

          {hasMultiAttr && (
            <div className="grid gap-2 rounded-xl border border-line bg-soft/60 p-2.5">
              <span className="text-xs font-semibold text-ink">Attributes for combinations:</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {variantAttributes.map((attr, aIdx) => (
                  <div key={aIdx} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                    <Field
                      label={`Attribute ${aIdx + 1}`}
                      value={attr.name}
                      onChange={e => {
                        const nextName = e.target.value;
                        onVariantAttributes(variantAttributes.map((a, i) => (i === aIdx ? { ...a, name: nextName } : a)));
                      }}
                    />
                    <Field label="Selector style">
                      <Select
                        value={attr.displayType}
                        onChange={e => onVariantAttributes(variantAttributes.map((a, i) => (i === aIdx ? { ...a, displayType: e.target.value } : a)))}
                      >
                        {DISPLAY_TYPES.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </Select>
                    </Field>
                    {variantAttributes.length > 2 && (
                      <button type="button" className="icon-button self-end size-9 danger" onClick={() => onVariantAttributes(variantAttributes.filter((_, i) => i !== aIdx))}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {variantsEnabled && (
            <div className="grid gap-2">
              {variants.map((item, index) => {
                return (
                  <div key={item.key} className="grid gap-2 rounded-xl border border-line bg-soft/55 p-2.5">
                    {hasMultiAttr && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {variantAttributes.map((attr, aIdx) => {
                          const existingVal = item.attributes?.find(a => a.name === attr.name)?.value || '';
                          return (
                            <Field
                              key={aIdx}
                              label={attr.name}
                              placeholder={`Enter ${attr.name.toLowerCase()}`}
                              value={existingVal}
                              onChange={e => {
                                const val = e.target.value;
                                const nextAttrs = variantAttributes.map(def => ({
                                  name: def.name,
                                  value: def.name === attr.name ? val : (item.attributes?.find(a => a.name === def.name)?.value || ''),
                                }));
                                const autoName = nextAttrs.map(a => a.value).filter(Boolean).join(' — ');
                                updateAt(index, { attributes: nextAttrs, ...(autoName ? { name: autoName } : {}) });
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
                    <div className="grid gap-2 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
                      <Field label="Display name" required placeholder="Lavender / Yellow Duck — Large" value={item.name} onChange={e => updateAt(index, { name: e.target.value })} />
                      <Field label="Price ₹" type="number" step=".01" min="0" placeholder={parentPrice || '199'} value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)} onChange={e => updateAt(index, { price: e.target.value === '' ? '' : paise(e.target.value) })} />
                      <Field label="Stock qty" type="number" min="0" step=".001" placeholder="0" value={item.openingQty ?? ''} onChange={e => updateAt(index, { openingQty: e.target.value })} />
                      <div className="flex items-end gap-1">
                        <button type="button" className="icon-button size-9" title="Duplicate combination" onClick={() => duplicateVariant(index)}><Copy size={14} /></button>
                        <button type="button" className="icon-button danger size-9" title="Delete option" aria-label="Delete option" onClick={() => removeAt(index)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SubAccordion>

        {/* 5. Selling Units */}
        <SubAccordion
          id="selling-units"
          icon={Package}
          module="inventory"
          title="Selling Units"
          description="Sell as piece, packet, box, dozen, or mala with automatic stock conversion"
          summary={unitCount ? `${unitCount} unit${unitCount === 1 ? '' : 's'}` : undefined}
          badgeTone={unitCount ? 'active' : 'neutral'}
          open={Boolean(openSections['selling-units'])}
          onToggle={open => onToggleSection('selling-units', open)}
        >
          <SellingUnitsPanel
            isNew={!isEdit}
            currency={currency}
            baseUnit={baseUnit}
            onBaseUnitChange={onBaseUnitChange}
            singlePrice={parentPrice}
            singlePurchaseCost={singlePurchaseCost}
            openingLoose={openingLoose}
            value={unitConfig}
            onChange={onUnitConfig}
            variants={variantsEnabled ? variants : []}
            baseSizeLabel={baseSizeLabel}
            baseSelectable={!variantSelectionRequired && !(isSize && variants.some(variant => !variant.archived && variant.active !== false && variant.sizeGroup?.trim()))}
            sameVariantPrice={sameVariantPrice}
            variantSpecificUnits={variantSpecificUnits}
            onVariantSpecificUnits={onVariantSpecificUnits}
            onVariants={onVariants}
          />
        </SubAccordion>

        {/* 6. Quantity Pricing & Offers */}
        <SubAccordion
          id="quantity-pricing"
          icon={Percent}
          module="pos"
          title="Quantity Pricing & Offers"
          description="Bulk discounts, buy-more bundle tiers & live price preview"
          summary={offerCount ? `${offerCount} offer${offerCount === 1 ? '' : 's'}` : undefined}
          badgeTone={offerCount ? 'active' : 'neutral'}
          open={Boolean(openSections['quantity-pricing'])}
          onToggle={open => onToggleSection('quantity-pricing', open)}
        >
          <QuantityPricingPanel
            currency={currency}
            baseUnit={baseUnit}
            singlePrice={parentPrice}
            singlePurchaseCost={singlePurchaseCost}
            value={unitConfig}
            onChange={onUnitConfig}
            variants={variantsEnabled ? variants : []}
            variantSpecificUnits={variantSpecificUnits}
            sameVariantPrice={sameVariantPrice}
          />
        </SubAccordion>

        {/* 7. Variant Stock Summary */}
        <SubAccordion
          id="stock-summary"
          icon={Boxes}
          module="inventory"
          title="Variant Stock Summary"
          description="Calculated stock breakdown across all active variants"
          summary={variantsEnabled && activeVariants.length ? `${Number(totalVariantStock.toFixed(3))} ${baseUnit}s` : undefined}
          badgeTone={variantsEnabled && totalVariantStock > 0 ? 'active' : 'neutral'}
          open={Boolean(openSections['stock-summary'])}
          onToggle={open => onToggleSection('stock-summary', open)}
        >
          {isEdit && parentBaseStock > 0 && variants.length > 0 && (
            <div className="grid gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-amber-800 dark:text-amber-200">Unallocated parent stock: {parentQty} {baseUnit}</strong>
                <span className="font-semibold tabular-nums">Allocated: {totalVariantStock} / {parentQty} (Remaining: {remainingParent})</span>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                <input type="checkbox" checked={migrateParent} onChange={e => onMigrateParent(e.target.checked)} />
                <span>Transfer parent stock ({parentQty} {baseUnit}) into these variants on save</span>
              </label>
            </div>
          )}

          {activeVariants.length === 0 ? (
            <p className="text-xs text-muted">
              No variant inventory configured. Product uses standard single stock ({isEdit ? `${parentQty} ${baseUnit}` : `${Number(openingLoose || 0)} ${baseUnit}`}).
            </p>
          ) : (
            <div className="grid gap-2">
              <div className="grid gap-1.5">
                {activeVariants.map(v => {
                  const q = Number(v.openingQty) || 0;
                  const thresholdUnits = qty(threshold);
                  const state = q <= 0 ? 'Out of stock' : q <= thresholdUnits ? 'Low stock' : 'In stock';
                  const allowedUnits = unitConfig.multiUnitEnabled
                    ? (variantSpecificUnits && Array.isArray(v.allowedUnitKeys)
                        ? unitConfig.sellingUnits.filter(u => v.allowedUnitKeys.includes(u.key)).map(u => u.name)
                        : unitConfig.sellingUnits.map(u => u.name))
                    : [];
                  const effectiveSell = sameVariantPrice || v.price === '' || v.price === undefined
                    ? paise(parentPrice || 0)
                    : Number(v.price);
                  return (
                    <div key={v.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <strong className="text-ink">{v.name || 'Unnamed'}</strong>
                        {v.attributes?.length > 0 && (
                          <span className="ml-1.5 text-muted">({v.attributes.map(a => `${a.name}: ${a.value}`).join(', ')})</span>
                        )}
                        {allowedUnits.length > 0 && (
                          <span className="block text-[11px] text-muted">Units: {baseUnit}, {allowedUnits.join(', ')}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 tabular-nums">
                        {effectiveSell > 0 && <span className="text-muted">{price(effectiveSell, currency)}</span>}
                        <strong className="text-ink">{q} {baseUnit}</strong>
                        <span className={'rounded-full px-2 py-0.5 text-[10px] font-semibold ' + (q <= 0 ? 'bg-danger/15 text-danger' : q <= thresholdUnits ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-success/15 text-success')}>
                          {state}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-card px-3 py-2 text-xs font-semibold">
                <span>Total active stock ({baseUnit})</span>
                <span className="tabular-nums text-accent-text">{Number(totalVariantStock.toFixed(3))} {baseUnit}</span>
              </div>
            </div>
          )}
        </SubAccordion>

        {variantsEnabled && (
          <details className="rounded-xl border border-line bg-soft/45 px-3 py-2 text-xs">
            <summary className="cursor-pointer select-none font-semibold text-muted hover:text-ink">
              Optional selection rule &amp; technical SKU info
            </summary>
            <div className="mt-2 grid gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-ink">
                <input
                  type="checkbox"
                  checked={variantSelectionRequired === true}
                  onChange={e => onVariantSelectionRequired(e.target.checked)}
                />
                <span>Require customer to pick a specific option before Add to bag</span>
              </label>
              <p className="text-[11px] text-muted">
                Variant IDs and SKUs (e.g. {parentSku || 'SGS-XXX'}-{prefix}01) are assigned and locked automatically when saving.
              </p>
            </div>
          </details>
        )}
      </div>
    </details>
  );
}
