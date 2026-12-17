import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ImagePlus,
  Lock,
  Palette,
  Plus,
  Trash2,
} from 'lucide-react';
import { moneyNumber, paise, qty } from '../../services/api.js';
import { Field, Select } from '../ui/index.jsx';
import { PhotoInput } from './shared.jsx';
import { VARIANT_TYPES, variantSkuPrefix } from '../../../Shared/pricing.mjs';
import { resolveShadeColor, shadePresets } from '../../utils/shade-colors.js';
import { lookupCatalogueSwatch } from '../../utils/makeup-swatches.js';

const SIZE_PRESETS = ['50 ml', '100 ml', '200 ml', '250 ml', '400 ml', '500 ml', '1 L', '50 g', '100 g', '250 g', '500 g', '1 kg', '5 kg'];
const TYPE_LABELS = {
  design: 'Design (toys, prints, styles)',
  model: 'Model (editions, variants)',
  character: 'Character / Figure',
  colour: 'Colour',
  shade: 'Shade (cosmetics, lipsticks)',
  size: 'Size / Weight (ml, g, kg)',
  fragrance: 'Fragrance / Scent',
  material: 'Material',
  pattern: 'Pattern',
  finish: 'Finish',
  custom: 'Custom variant type…',
};

export const makeVariantKey = () => 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function createDefaultVariant(index, effectiveType = 'design', patch = {}) {
  const num = String(index + 1).padStart(2, '0');
  const defaultPrefix = effectiveType === 'model' ? 'Model' : effectiveType === 'character' ? 'Character' : 'Design';
  return {
    key: makeVariantKey(),
    sku: '',
    name: patch.images?.length ? `${defaultPrefix} ${num}` : '',
    variantType: effectiveType,
    images: [],
    color: '',
    size: '',
    shadeNumber: '',
    finish: '',
    barcode: '',
    mrp: '',
    price: '',
    openingQty: '',
    isDefault: index === 0,
    active: true,
    archived: false,
    ...patch,
  };
}

export function ProductVariantsEditor({
  isEdit,
  parentSku,
  parentPrice,
  parentMrp,
  parentBaseStock = 0,
  baseUnit = 'piece',
  details,
  shadeTypeHints,
  variantsEnabled,
  onVariantsEnabled,
  variantType,
  onVariantType,
  sameVariantPrice,
  onSameVariantPrice,
  variantSelectionRequired,
  onVariantSelectionRequired,
  variants,
  onVariants,
  migrateParent,
  onMigrateParent,
  savedKeys = new Set(),
}) {
  const [extraPhotosOpen, setExtraPhotosOpen] = useState(null);
  const [customType, setCustomType] = useState(() =>
    variantType && !VARIANT_TYPES.includes(variantType.toLowerCase()) ? variantType : '',
  );
  const selectTypeValue = !variantType
    ? 'design'
    : VARIANT_TYPES.includes(variantType.toLowerCase())
      ? variantType.toLowerCase()
      : 'custom';
  const effectiveType = selectTypeValue === 'custom' ? (customType.trim() || 'custom') : selectTypeValue;
  const isShade = effectiveType === 'shade';
  const isSize = effectiveType === 'size';
  const isPhotoMode = !isShade && !isSize;

  const addBlankVariant = (patch = {}) => {
    onVariants([
      ...variants,
      createDefaultVariant(variants.length, effectiveType, patch),
    ]);
  };

  const updateAt = (index, patch) => {
    onVariants(variants.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const moveAt = (index, delta) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= variants.length) return;
    const copy = [...variants];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    onVariants(copy);
  };

  const removeAt = (index) => {
    onVariants(variants.filter((_, i) => i !== index));
  };

  const prefix = variantSkuPrefix(effectiveType);
  const activeVariants = variants.filter(v => !v.archived && v.active !== false);
  const totalVariantStock = activeVariants.reduce((sum, v) => sum + (Number(v.openingQty) > 0 ? Number(v.openingQty) : 0), 0);
  const parentQty = qty(parentBaseStock || 0);
  const remainingParent = Math.max(0, Number((parentQty - totalVariantStock).toFixed(3)));
  const missingPhotoDesigns = isPhotoMode
    ? activeVariants.filter(v => !(v.images?.length > 0))
    : [];

  return (
    <div className="grid gap-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/65 px-3 py-2.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={variantsEnabled}
            onChange={e => onVariantsEnabled(e.target.checked)}
          />
          <span>Different designs / models in these photos</span>
        </label>
        {!variantsEnabled && (
          <button
            type="button"
            className="text-button text-xs"
            onClick={() => {
              onVariantType('shade');
              onVariantsEnabled(true);
            }}
          >
            Or add Shades / Pack sizes
          </button>
        )}
      </div>

      {variantsEnabled && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 py-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={sameVariantPrice}
                onChange={e => onSameVariantPrice(e.target.checked)}
              />
              <span>Same price for all {isShade ? 'shades' : isSize ? 'sizes' : 'designs'}</span>
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-tint px-2.5 py-0.5 font-semibold text-accent-text tabular-nums">
                Total stock: {Number(totalVariantStock.toFixed(3))} {baseUnit}{totalVariantStock === 1 ? '' : 's'}
              </span>
              <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => addBlankVariant()}>
                <Plus size={14} /> Add {isShade ? 'shade' : isSize ? 'size' : 'design'}
              </button>
            </div>
          </div>

          {isEdit && parentBaseStock > 0 && variants.length > 0 && (
            <div className="grid gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-amber-800 dark:text-amber-200">
                  Existing unallocated parent stock: {parentQty} {baseUnit}
                </strong>
                <span className="font-semibold tabular-nums">
                  Allocated: {totalVariantStock} / {parentQty} {baseUnit} (Remaining: {remainingParent})
                </span>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={migrateParent}
                  onChange={e => onMigrateParent(e.target.checked)}
                />
                <span>Transfer parent stock ({parentQty} {baseUnit}) into these variants on save</span>
              </label>
              {migrateParent && totalVariantStock > parentQty && (
                <p className="form-error">Allocated stock ({totalVariantStock}) cannot exceed parent stock ({parentQty}).</p>
              )}
            </div>
          )}

          {missingPhotoDesigns.length > 0 && (
            <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200" role="status">
              Add a photo to {missingPhotoDesigns.map(v => `"${v.name || 'unnamed'}"`).join(', ')} so customers can tap its photo thumbnail to select it.
            </p>
          )}

          {isShade && (
            <div className="flex flex-wrap gap-1.5">
              {shadePresets.map(([presetName]) => {
                const presetColor = lookupCatalogueSwatch(presetName, details) || resolveShadeColor(presetName, shadeTypeHints);
                const already = variants.some(v => v.name?.toLowerCase() === presetName.toLowerCase());
                return (
                  <button
                    key={presetName}
                    type="button"
                    disabled={already}
                    onClick={() => addBlankVariant({ name: presetName, color: presetColor, matchShadeName: true })}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-soft px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-accent hover:bg-tint disabled:opacity-45"
                  >
                    <span className="size-3 rounded-full border border-black/15" style={{ background: presetColor }} />
                    <span>{presetName}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isSize && (
            <div className="flex flex-wrap gap-1.5">
              {SIZE_PRESETS.map(presetLabel => {
                const already = variants.some(v => v.name?.toLowerCase() === presetLabel.toLowerCase());
                return (
                  <button
                    key={presetLabel}
                    type="button"
                    disabled={already}
                    onClick={() => addBlankVariant({ name: presetLabel, size: presetLabel })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-accent hover:bg-tint disabled:opacity-45"
                  >
                    <span>{presetLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid gap-2.5">
            {variants.map((item, index) => {
              const isSaved = isEdit && savedKeys.has(item.key);
              const primaryImg = item.images?.[0] || '';
              const catalogueColor = isShade ? lookupCatalogueSwatch(item.name || '', details) : '';
              const resolvedColor = item.matchShadeName
                ? (catalogueColor || resolveShadeColor(item.name || '', shadeTypeHints))
                : (item.color || '');
              const showPhotosDrawer = extraPhotosOpen === item.key;

              return (
                <article
                  key={item.key}
                  className={'grid gap-2.5 rounded-2xl border p-3 ' + (item.archived ? 'border-line/60 bg-soft/35 opacity-70' : 'border-line bg-soft/60')}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    {isShade && resolvedColor && !primaryImg ? (
                      <span className="mt-1 size-12 shrink-0 rounded-full border border-black/20" style={{ background: resolvedColor }} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setExtraPhotosOpen(showPhotosDrawer ? null : item.key)}
                        className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white p-1 text-muted transition-colors hover:border-accent"
                        title={primaryImg ? 'Change or add photo for this design' : 'Upload or capture photo'}
                      >
                        {primaryImg ? (
                          <img src={primaryImg} alt={item.name || `Design ${index + 1}`} className="size-full object-contain" />
                        ) : (
                          <ImagePlus size={20} />
                        )}
                        {(item.images?.length || 0) > 1 && (
                          <span className="absolute right-0.5 bottom-0.5 rounded bg-black/75 px-1 text-[10px] font-bold text-white">
                            +{item.images.length - 1}
                          </span>
                        )}
                      </button>
                    )}

                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
                      <Field
                        label={isShade ? 'Shade name' : isSize ? 'Pack size' : 'Design name'}
                        required
                        placeholder={isShade ? 'Pink Valentine' : isSize ? '100 ml' : `Design ${String(index + 1).padStart(2, '0')}`}
                        value={item.name}
                        onChange={e => {
                          const patch = { name: e.target.value };
                          if (isShade) patch.matchShadeName = true;
                          updateAt(index, patch);
                        }}
                      />

                      {!sameVariantPrice && (
                        <Field
                          label={`Selling price ₹${parentPrice ? ` (default ₹${parentPrice})` : ''}`}
                          type="number"
                          step=".01"
                          min="0"
                          placeholder={parentPrice || '199'}
                          value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)}
                          onChange={e => updateAt(index, { price: e.target.value === '' ? '' : paise(e.target.value) })}
                        />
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

                    <div className="flex shrink-0 items-center gap-1 pt-1">
                      <button
                        type="button"
                        className="icon-button danger size-8"
                        title="Delete"
                        aria-label="Delete"
                        onClick={() => removeAt(index)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isShade && (
                        <button
                          type="button"
                          className="text-button min-h-7 text-xs"
                          onClick={() => setExtraPhotosOpen(showPhotosDrawer ? null : item.key)}
                        >
                          <ImagePlus size={13} />
                          {showPhotosDrawer
                            ? 'Hide photos'
                            : primaryImg
                              ? 'Add another photo of this design'
                              : 'Upload / capture photo'}
                        </button>
                      )}
                      {item.archived && <span className="rounded bg-danger/15 px-1.5 py-0.5 text-[11px] font-semibold text-danger">Archived</span>}
                    </div>
                    <details className="w-full sm:w-auto">
                      <summary className="cursor-pointer select-none text-[11px] font-medium text-muted hover:text-ink">
                        Optional MRP &amp; details
                      </summary>
                      <div className="mt-2 grid gap-2 rounded-xl border border-line bg-card p-2.5 sm:grid-cols-4">
                        {!sameVariantPrice && (
                          <Field
                            label={`MRP ₹${parentMrp ? ` (default ₹${parentMrp})` : ''}`}
                            type="number"
                            step=".01"
                            min="0"
                            placeholder={parentMrp || '599'}
                            value={item.mrp === '' || item.mrp === undefined ? '' : moneyNumber(item.mrp)}
                            onChange={e => updateAt(index, { mrp: e.target.value === '' ? '' : paise(e.target.value) })}
                          />
                        )}
                        <Field
                          label="Barcode (optional)"
                          placeholder="Optional barcode"
                          value={item.barcode || ''}
                          onChange={e => updateAt(index, { barcode: e.target.value })}
                        />
                        <Field
                          label="Size / fit note"
                          placeholder="25 cm, Medium"
                          value={item.size || ''}
                          onChange={e => updateAt(index, { size: e.target.value })}
                        />
                        <div className="flex flex-wrap items-end justify-between gap-1.5">
                          {isShade && (
                            <div className="flex items-center gap-1.5">
                              <Palette size={13} className="text-muted" />
                              <input
                                type="color"
                                aria-label={`Color for ${item.name || index + 1}`}
                                className="h-9 w-11 cursor-pointer rounded-lg border border-line bg-card p-0.5"
                                value={resolvedColor || '#e2e8f0'}
                                onChange={e => updateAt(index, { color: e.target.value, matchShadeName: false })}
                              />
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <button type="button" className="icon-button size-8" disabled={index === 0} title="Move earlier" onClick={() => moveAt(index, -1)}>
                              <ArrowUp size={13} />
                            </button>
                            <button type="button" className="icon-button size-8" disabled={index === variants.length - 1} title="Move later" onClick={() => moveAt(index, 1)}>
                              <ArrowDown size={13} />
                            </button>
                            <span className="inline-flex items-center gap-1 rounded bg-soft px-1.5 py-1 text-[10px] font-mono text-muted">
                              <Lock size={10} /> {item.sku || `${parentSku || 'SGS-XXX'}-${prefix}${String(index + 1).padStart(2, '0')}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </details>
                  </div>

                  {showPhotosDrawer && (
                    <div className="rounded-xl border border-line bg-card p-2.5">
                      <PhotoInput
                        multiple
                        limit={10}
                        images={item.images || []}
                        onChange={nextImgs => updateAt(index, { images: nextImgs })}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <details className="rounded-xl border border-line bg-soft/50 px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-muted hover:text-ink">
              <span>Advanced options (variant type, selection rule &amp; auto SKUs)</span>
              <ChevronDown size={14} />
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Variant type">
                <Select
                  value={selectTypeValue}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'custom') onVariantType(customType || 'Style');
                    else onVariantType(val);
                  }}
                >
                  {VARIANT_TYPES.map(type => (
                    <option key={type} value={type}>{TYPE_LABELS[type] || type}</option>
                  ))}
                </Select>
              </Field>
              {selectTypeValue === 'custom' && (
                <Field
                  label="Custom type name"
                  placeholder="Flavour, Edition, Style"
                  value={customType}
                  onChange={e => {
                    setCustomType(e.target.value);
                    onVariantType(e.target.value || 'custom');
                  }}
                />
              )}
              <div className="flex items-end">
                <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={variantSelectionRequired === true}
                    onChange={e => onVariantSelectionRequired(e.target.checked)}
                  />
                  <span>Require customer to pick a {effectiveType} before Add to bag</span>
                </label>
              </div>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
