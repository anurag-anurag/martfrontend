import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ALL_UNITS, packMetrics, priceLine } from '../../../Shared/pricing.mjs';
import { milli, moneyNumber, paise, price } from '../../services/api.js';
import { Field, Select } from '../ui/index.jsx';

const slugKey = (value, fallback) =>
  (value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || fallback;

export function initialUnitConfig(row = {}) {
  return {
    unit: row.unit || 'piece',
    multiUnitEnabled: !!row.multiUnitEnabled,
    autoPackPricing: !!row.autoPackPricing,
    quantityOffersEnabled: !!row.quantityOffersEnabled,
    sealedPackTracking: !!row.sealedPackTracking,
    baseAllowedUnitKeys: row.baseAllowedUnitKeys,
    sellingUnits: (row.sellingUnits || []).map(item => ({
      key: item.key,
      name: item.name,
      nameHi: item.nameHi || '',
      preset: ALL_UNITS.includes(item.name.toLowerCase()) ? item.name.toLowerCase() : 'custom',
      conversion: String((item.conversion || 1000) / 1000),
      price: item.price === undefined ? '' : String(moneyNumber(item.price)),
      purchasePrice: item.purchasePrice === undefined ? '' : String(moneyNumber(item.purchasePrice)),
      mrp: item.mrp === undefined ? '' : String(moneyNumber(item.mrp)),
      barcode: item.barcode || '',
      autoConvert: item.autoConvert !== false,
      active: item.active !== false,
    })),
    quantityRules: (row.quantityRules || []).map(rule => ({
      key: rule.key,
      unitKey: rule.unitKey || '',
      variantKey: rule.variantKey,
      sizeGroup: rule.sizeGroup,
      minQuantity: String((rule.minQuantity || 1000) / 1000),
      offerType: rule.offerType || 'bundle-total',
      value: rule.offerType === 'percent'
        ? String((rule.value || 0) / 100)
        : String(moneyNumber(rule.value || 0)),
      repeatable: rule.repeatable !== false,
      title: rule.title || '',
      startDate: rule.startDate || '',
      endDate: rule.endDate || '',
      active: rule.active !== false,
    })),
    unitSettings: {
      showPackSavings: row.unitSettings?.showPackSavings ?? true,
      showOfferSuggestions: row.unitSettings?.showOfferSuggestions ?? true,
      customerUnitSelection: row.unitSettings?.customerUnitSelection ?? true,
    },
    openingPacks: {},
  };
}

export function serializeUnitConfig(config, basePrice, basePurchaseCost) {
  const seenKeys = new Set();
  const sellingUnits = config.sellingUnits
    .filter(item => item.name.trim() && Number(item.conversion) > 0 && item.price !== '')
    .map((item, index) => {
      let key = item.key || slugKey(item.name, 'unit-' + (index + 1));
      while (seenKeys.has(key) || key === 'base') key = key + '-' + (index + 1);
      seenKeys.add(key);
      return {
        key,
        name: item.name.trim(),
        ...(item.nameHi?.trim() ? { nameHi: item.nameHi.trim() } : {}),
        conversion: milli(item.conversion),
        price: paise(item.price),
        ...(item.mrp !== '' && Number(item.mrp) > 0 ? { mrp: paise(item.mrp) } : {}),
        ...(item.purchasePrice !== '' ? { purchasePrice: paise(item.purchasePrice) } : {}),
        ...(item.barcode.trim() ? { barcode: item.barcode.trim() } : {}),
        autoConvert: item.autoConvert !== false,
        active: item.active !== false,
      };
    });

  const quantityRules = config.quantityRules
    .filter(rule => Number(rule.minQuantity) >= 1 && rule.value !== '')
    .map((rule, index) => ({
      key: rule.key || 'rule-' + (index + 1),
      unitKey: rule.unitKey || '',
      ...(rule.variantKey !== undefined && { variantKey: rule.variantKey }),
      ...(rule.sizeGroup && { sizeGroup: rule.sizeGroup }),
      minQuantity: milli(Math.round(Number(rule.minQuantity))),
      offerType: rule.offerType || 'bundle-total',
      value: rule.offerType === 'percent'
        ? Math.round(Number(rule.value) * 100)
        : paise(rule.value),
      repeatable: rule.repeatable !== false,
      ...(rule.title.trim() ? { title: rule.title.trim() } : {}),
      ...(rule.startDate ? { startDate: rule.startDate } : {}),
      ...(rule.endDate ? { endDate: rule.endDate } : {}),
      active: rule.active !== false,
    }));

  const openingPacks = Object.entries(config.openingPacks || {})
    .map(([unitKey, count]) => ({ unitKey, count: Number(count) || 0 }))
    .filter(row => row.count > 0 && sellingUnits.some(u => u.key === row.unitKey));

  return {
    multiUnitEnabled: !!config.multiUnitEnabled,
    autoPackPricing: !!config.autoPackPricing,
    quantityOffersEnabled: !!config.quantityOffersEnabled,
    sealedPackTracking: !!config.sealedPackTracking,
    sellingUnits,
    quantityRules,
    ...(Array.isArray(config.baseAllowedUnitKeys) && {
      baseAllowedUnitKeys: config.baseAllowedUnitKeys.filter(key => seenKeys.has(key)),
    }),
    unitSettings: config.unitSettings,
    openingPacks,
    previewProduct: {
      unit: config.unit || 'piece',
      pricingMode: 'selling',
      price: paise(basePrice || 0),
      purchasePrice: paise(basePurchaseCost || 0),
      multiUnitEnabled: !!config.multiUnitEnabled,
      autoPackPricing: !!config.autoPackPricing,
      quantityOffersEnabled: !!config.quantityOffersEnabled,
      sellingUnits,
      quantityRules,
    },
  };
}

export function SellingUnitsPanel({
  isNew,
  currency,
  baseUnit,
  onBaseUnitChange,
  singlePrice,
  singlePurchaseCost,
  openingLoose,
  value,
  onChange,
  variants = [],
  baseSizeLabel,
  baseSelectable = true,
  sameVariantPrice,
  variantSpecificUnits = false,
  onVariantSpecificUnits,
  onVariants,
}) {
  const serialized = useMemo(
    () => serializeUnitConfig({ ...value, unit: baseUnit }, singlePrice, singlePurchaseCost),
    [value, baseUnit, singlePrice, singlePurchaseCost],
  );
  const singlePaise = paise(singlePrice || 0);
  const singleCostPaise = paise(singlePurchaseCost || 0);
  const fmt = amount => price(amount, currency);
  const fmtExact = amount => {
    const rounded = Math.round(amount * 100) / 100;
    return '₹' + (rounded / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  };
  const update = patch => onChange({ ...value, ...patch });
  const updateUnit = (index, patch) =>
    update({
      sellingUnits: value.sellingUnits.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  const activeVars = variants.filter(v => !v.archived && v.active !== false);
  const existingKeys = value.sellingUnits.map(unit => unit.key);
  const hasSizeGroups = activeVars.some(variant => Boolean(variant.sizeGroup?.trim()));
  const allowedKeys = keys => {
    if (!variantSpecificUnits) return existingKeys;
    if (Array.isArray(keys)) return keys;
    return hasSizeGroups ? [] : existingKeys;
  };
  const addUnit = () => {
    const index = value.sellingUnits.length + 1;
    const assignSizes = activeVars.length > 0;
    if (assignSizes) {
      onVariantSpecificUnits(true);
      onVariants(variants.map(variant => (
        variant.archived || variant.active === false
          ? variant
          : { ...variant, allowedUnitKeys: allowedKeys(variant.allowedUnitKeys) }
      )));
    }
    update({
      multiUnitEnabled: true,
      ...(assignSizes && { baseAllowedUnitKeys: allowedKeys(value.baseAllowedUnitKeys) }),
      sellingUnits: [
        ...value.sellingUnits,
        {
          key: 'pack-' + Date.now().toString(36) + '-' + index,
          name: 'Mala',
          preset: 'mala',
          conversion: '16',
          price: '',
          purchasePrice: '',
          mrp: '',
          barcode: '',
          autoConvert: true,
          active: true,
        },
      ],
    });
  };
  const removeUnit = index => {
    const removedKey = value.sellingUnits[index]?.key;
    const nextPacks = { ...(value.openingPacks || {}) };
    if (removedKey) delete nextPacks[removedKey];
    update({
      sellingUnits: value.sellingUnits.filter((_, i) => i !== index),
      quantityRules: value.quantityRules.filter(rule => rule.unitKey !== removedKey),
      openingPacks: nextPacks,
    });
  };
  const totalOpeningBase = useMemo(() => {
    const loose = Number(openingLoose) || 0;
    const fromPacks = serialized.sellingUnits.reduce((sum, u) => {
      const count = Number(value.openingPacks?.[u.key]) || 0;
      return sum + (count * u.conversion) / 1000;
    }, 0);
    return loose + fromPacks;
  }, [openingLoose, serialized.sellingUnits, value.openingPacks]);
  const isPresetBase = ALL_UNITS.includes(String(baseUnit).toLowerCase());
  const packSizes = [
    ...(baseSelectable ? [{ key: '', name: baseSizeLabel || 'Base size', allowedUnitKeys: value.baseAllowedUnitKeys }] : []),
    ...activeVars,
  ];
  const setPackAssignment = (size, unitKey, checked) => {
    const previous = allowedKeys(size.allowedUnitKeys);
    const keys = checked ? [...previous, unitKey] : previous.filter(key => key !== unitKey);
    if (!size.key) update({ baseAllowedUnitKeys: keys });
    else onVariants(variants.map(variant => variant.key === size.key ? { ...variant, allowedUnitKeys: keys } : variant));
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 rounded-xl border border-line bg-soft p-3 sm:grid-cols-2">
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold sm:col-span-2">
          <input
            type="checkbox"
            checked={value.multiUnitEnabled}
            onChange={e => update({ multiUnitEnabled: e.target.checked })}
          />
          <span>Sell in packets, boxes, dozens or other pack units</span>
        </label>
        <Field label="Base selling unit">
          <Select
            value={isPresetBase ? baseUnit.toLowerCase() : 'custom'}
            onChange={e => onBaseUnitChange(e.target.value === 'custom' ? 'custom' : e.target.value)}
          >
            {ALL_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
            <option value="custom">Custom unit…</option>
          </Select>
        </Field>
        {!isPresetBase && (
          <Field
            label="Custom base unit name"
            value={baseUnit === 'custom' ? '' : baseUnit}
            onChange={e => onBaseUnitChange(e.target.value)}
            placeholder="pouch, tray"
          />
        )}
      </div>

      {value.multiUnitEnabled && (
        <div className="grid gap-3 rounded-xl border border-line bg-soft p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-ink">Packaging levels &amp; selling units</h4>
              <p className="text-xs text-muted">Configure Mala, Strip, Packet, Box, Carton, or custom packs sharing the base stock.</p>
            </div>
            <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={addUnit}>
              <Plus size={14} /> Add selling unit
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={value.autoPackPricing}
                onChange={e => update({ autoPackPricing: e.target.checked })}
              />
              <span>Automatic pack pricing (loose-to-pack conversion)</span>
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={value.sealedPackTracking}
                onChange={e => update({ sealedPackTracking: e.target.checked })}
              />
              <span>Sealed-pack inventory tracking</span>
            </label>
          </div>

          {activeVars.length > 0 && value.sellingUnits.length > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={!variantSpecificUnits}
                onChange={e => onVariantSpecificUnits(!e.target.checked)}
              />
              <span>Use the same selling units for all variants</span>
            </label>
          )}
          {value.sellingUnits.map((unit, index) => {
            const conv = Number(unit.conversion) || 0;
            const assignedSizes = variantSpecificUnits
              ? packSizes.filter(size => allowedKeys(size.allowedUnitKeys).includes(unit.key))
              : [];
            const referenceSize = assignedSizes.length === 1 ? assignedSizes[0] : null;
            const referencePrice = !sameVariantPrice && referenceSize?.price !== undefined && referenceSize.price !== ''
              ? Number(referenceSize.price)
              : singlePaise;
            const metrics = packMetrics(referencePrice, singleCostPaise, {
              conversion: Math.round(conv * 1000),
              price: paise(unit.price || 0),
              purchasePrice: unit.purchasePrice !== '' ? paise(unit.purchasePrice) : undefined,
            });
            return (
              <div key={unit.key} className="grid gap-3 rounded-xl border border-line bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">Unit #{index + 1}: {unit.name || 'Pack'}</strong>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={unit.autoConvert !== false}
                        onChange={e => updateUnit(index, { autoConvert: e.target.checked })}
                      />
                      Auto pack pricing
                    </label>
                    <button type="button" className="text-button danger" aria-label="Remove selling unit" title="Remove" onClick={() => removeUnit(index)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <Field label="Unit type">
                    <Select
                      value={unit.preset}
                      onChange={e => {
                        const preset = e.target.value;
                        const label = preset === 'custom' ? '' : preset.charAt(0).toUpperCase() + preset.slice(1);
                        updateUnit(index, {
                          preset,
                          name: label || unit.name,
                        });
                      }}
                    >
                      {ALL_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                      <option value="custom">Custom unit…</option>
                    </Select>
                  </Field>
                  <Field
                    label="Selling unit name"
                    value={unit.name}
                    onChange={e => updateUnit(index, { name: e.target.value })}
                    placeholder="Packet, Box of 6"
                  />
                  <Field
                    placeholder="12"
                    label={`Pieces / ${baseUnit}s included`}
                    type="number"
                    min="0.001"
                    step=".001"
                    value={unit.conversion}
                    onChange={e => updateUnit(index, { conversion: e.target.value })}
                  />
                  <Field
                    placeholder="150.00"
                    label="Selling price ₹"
                    type="number"
                    min="0"
                    step=".01"
                    value={unit.price}
                    onChange={e => updateUnit(index, { price: e.target.value })}
                  />
                  <Field
                    placeholder="180.00"
                    label="MRP (optional)"
                    type="number"
                    min="0"
                    step=".01"
                    value={unit.mrp}
                    onChange={e => updateUnit(index, { mrp: e.target.value })}
                  />
                  <Field
                    placeholder="110.00"
                    label="Purchase cost (optional)"
                    type="number"
                    min="0"
                    step=".01"
                    value={unit.purchasePrice}
                    onChange={e => updateUnit(index, { purchasePrice: e.target.value })}
                  />
                  {isNew && (
                    <Field
                      placeholder="0"
                      label={`Opening sealed ${unit.name || 'packs'}`}
                      type="number"
                      min="0"
                      step="1"
                      value={value.openingPacks?.[unit.key] ?? ''}
                      onChange={e => update({ openingPacks: { ...value.openingPacks, [unit.key]: e.target.value } })}
                    />
                  )}
                </div>
                {variantSpecificUnits && activeVars.length > 0 && (
                  <fieldset className="grid gap-2 rounded-lg border border-line px-3 pb-2 text-sm">
                    <legend className="px-1 font-semibold">Available sizes</legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {packSizes.map(size => (
                        <label key={size.key || 'base'} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={allowedKeys(size.allowedUnitKeys).includes(unit.key)}
                            onChange={event => setPackAssignment(size, unit.key, event.target.checked)}
                          />
                          {size.name || 'Unnamed variant'}
                        </label>
                      ))}
                    </div>
                    {assignedSizes.length === 0 && (
                      <p className="text-xs text-muted">Select a size to make this pack available.</p>
                    )}
                  </fieldset>
                )}
                {conv > 0 && unit.price !== '' && (
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-soft p-2.5 text-xs sm:grid-cols-4">
                    <div><span className="text-muted">Normal pack value{referenceSize?.key ? ` (${referenceSize.name})` : ''}</span><strong className="block">{fmt(metrics.normalValue)}</strong></div>
                    <div><span className="text-muted">Customer savings</span><strong className="block text-accent">{fmt(metrics.savings)} ({metrics.discountPercent}%)</strong></div>
                    <div><span className="text-muted">Effective / {baseUnit}</span><strong className="block">{fmtExact(metrics.effectiveUnitPrice)}</strong></div>
                    <div><span className="text-muted">Est. profit (margin)</span><strong className="block">{fmt(metrics.grossProfit)} ({metrics.grossMarginPercent}%)</strong></div>
                  </div>
                )}
              </div>
            );
          })}

          {isNew && value.sellingUnits.length > 0 && (
            <p className="text-xs font-semibold text-ink">
              Total opening inventory in base units: {totalOpeningBase} {baseUnit}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function QuantityPricingPanel({
  currency,
  baseUnit,
  singlePrice,
  singlePurchaseCost,
  value,
  onChange,
  variants = [],
  variantSpecificUnits,
  sameVariantPrice,
}) {
  const serialized = useMemo(
    () => serializeUnitConfig({ ...value, unit: baseUnit }, singlePrice, singlePurchaseCost),
    [value, baseUnit, singlePrice, singlePurchaseCost],
  );
  const fmt = amount => price(amount, currency);
  const activeVariants = variants.filter(variant => !variant.archived && variant.active !== false);
  const sizeGroups = new Map(activeVariants.filter(variant => variant.sizeGroup?.trim())
    .map(variant => [variant.sizeGroup.trim().toLowerCase(), variant.sizeGroup.trim()]));
  const [previewKey, setPreviewKey] = useState(() => sizeGroups.size ? activeVariants[0]?.key || '' : '');
  const previewVariant = activeVariants.some(variant => variant.key === previewKey) ? previewKey : '';
  const previewProduct = {
    ...serialized.previewProduct,
    variantSpecificUnits,
    baseAllowedUnitKeys: serialized.baseAllowedUnitKeys,
    variants: activeVariants.map(variant => ({
      ...variant,
      sizeGroup: variant.sizeGroup?.trim(),
      price: sameVariantPrice || variant.price === '' ? undefined : variant.price,
      mrp: sameVariantPrice || variant.mrp === '' ? undefined : variant.mrp,
    })),
  };
  const variantLabel = variant => variant.sizeGroup?.trim() && variant.sizeGroup.trim() !== variant.name
    ? `${variant.sizeGroup.trim()} · ${variant.name}`
    : variant.name;
  const update = patch => onChange({ ...value, ...patch });
  const addRule = () => {
    const index = value.quantityRules.length + 1;
    update({
      quantityOffersEnabled: true,
      quantityRules: [
        ...value.quantityRules,
        {
          key: 'offer-' + Date.now().toString(36) + '-' + index,
          unitKey: '',
          scopePending: activeVariants.length > 0,
          minQuantity: '2',
          offerType: 'bundle-total',
          value: '',
          repeatable: true,
          title: '',
          startDate: '',
          endDate: '',
          active: true,
        },
      ],
    });
  };
  const updateRule = (index, patch) =>
    update({
      quantityRules: value.quantityRules.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  const sampleQuantities = useMemo(() => {
    const baseSamples = [...new Set([1, 2, 3, ...serialized.quantityRules.map(rule => rule.minQuantity / 1000)])];
    for (const u of serialized.sellingUnits) {
      const conv = Math.round(u.conversion / 1000);
      if (conv > 1 && u.conversion % 1000 === 0) {
        for (const q of [conv, conv + 1, conv * 2]) {
          if (!baseSamples.includes(q)) baseSamples.push(q);
        }
      }
    }
    return baseSamples.slice(0, 9);
  }, [serialized.sellingUnits, serialized.quantityRules]);

  const activeRuleSigs = value.quantityRules
    .filter(r => r.active !== false && Number(r.minQuantity) >= 1)
    .map(r => JSON.stringify([r.sizeGroup?.toLowerCase(), r.variantKey, r.unitKey, Number(r.minQuantity)]));
  const hasTierConflict = new Set(activeRuleSigs).size !== activeRuleSigs.length;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft p-3">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={value.quantityOffersEnabled}
            onChange={e => update({ quantityOffersEnabled: e.target.checked })}
          />
          <span>Enable quantity pricing &amp; bundle offers</span>
        </label>
        <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={addRule}>
          <Plus size={14} /> Add offer rule
        </button>
      </div>

      {hasTierConflict && (
        <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200" role="status">
          Multiple active offers use the same minimum quantity — the store automatically picks the best customer savings without double-discounting.
        </p>
      )}

      {value.quantityOffersEnabled && value.quantityRules.map((rule, index) => (
        <div key={rule.key} className="grid gap-2.5 rounded-xl border border-line bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={rule.active !== false}
                onChange={e => updateRule(index, { active: e.target.checked })}
              />
              Rule #{index + 1} active
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={rule.repeatable !== false}
                  onChange={e => updateRule(index, { repeatable: e.target.checked })}
                />
                Repeatable offer
              </label>
              <button
                type="button"
                className="text-button danger"
                aria-label="Remove quantity rule"
                title="Remove"
                onClick={() => update({ quantityRules: value.quantityRules.filter((_, i) => i !== index) })}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {activeVariants.length > 0 && (
              <Field label="Offer applies to">
                <Select value={rule.scopePending ? 'choose' : rule.sizeGroup ? `size:${rule.sizeGroup.toLowerCase()}` : rule.variantKey === undefined ? 'all' : `variant:${rule.variantKey}`}
                  onChange={event => {
                    const scope = event.target.value;
                    updateRule(index, {
                      scopePending: scope === 'choose',
                      variantKey: scope.startsWith('variant:') ? scope.slice(8) : undefined,
                      sizeGroup: scope.startsWith('size:') ? sizeGroups.get(scope.slice(5)) : undefined,
                    });
                  }}>
                  <option value="choose" disabled>Choose a size or variant</option>
                  <option value="all">All sizes and variants</option>
                  {!sizeGroups.size && <option value="variant:">Base size only</option>}
                  {[...sizeGroups].map(([key, label]) => <option key={key} value={`size:${key}`}>{label} (all variants)</option>)}
                  {activeVariants.map(variant => <option key={variant.key} value={`variant:${variant.key}`}>{variantLabel(variant)} only</option>)}
                </Select>
              </Field>
            )}
            <Field label="Applies to unit">
              <Select value={rule.unitKey} onChange={e => updateRule(index, { unitKey: e.target.value })}>
                <option value="">Base unit ({baseUnit})</option>
                {serialized.sellingUnits.map(u => <option key={u.key} value={u.key}>{u.name}</option>)}
              </Select>
            </Field>
            <Field label="Offer type">
              <Select value={rule.offerType} onChange={e => updateRule(index, { offerType: e.target.value })}>
                <option value="bundle-total">Buy X at fixed total price</option>
                <option value="per-unit">Quantity per-unit price</option>
                <option value="percent">Percentage quantity discount</option>
              </Select>
            </Field>
            <Field
              placeholder="2"
              label="Minimum quantity"
              type="number"
              min="1"
              step="1"
              value={rule.minQuantity}
              onChange={e => updateRule(index, { minQuantity: e.target.value })}
            />
            <Field
              placeholder={rule.offerType === 'percent' ? '10' : rule.offerType === 'per-unit' ? '8.00' : '16.00'}
              label={rule.offerType === 'percent' ? 'Discount %' : rule.offerType === 'per-unit' ? 'Per-unit price ₹' : 'Offer total price ₹'}
              type="number"
              min="0"
              max={rule.offerType === 'percent' ? '100' : undefined}
              step=".01"
              value={rule.value}
              onChange={e => updateRule(index, { value: e.target.value })}
            />
            <Field label="Offer title (optional)" value={rule.title} onChange={e => updateRule(index, { title: e.target.value })} placeholder="Buy 2 for ₹16" />
            <div className="grid grid-cols-2 gap-2">
              <Field hint="15 Dec 2026" label="Start date" type="date" value={rule.startDate} onChange={e => updateRule(index, { startDate: e.target.value })} />
              <Field hint="31 Dec 2026" label="End date" type="date" value={rule.endDate} min={rule.startDate || undefined} onChange={e => updateRule(index, { endDate: e.target.value })} />
            </div>
          </div>
        </div>
      ))}

      {(value.multiUnitEnabled || value.quantityOffersEnabled) && singlePrice !== '' && (
        <div className="grid gap-1.5 rounded-xl border border-line bg-card p-3">
          <p className="text-xs font-semibold text-muted">Effective price preview ({baseUnit})</p>
          {activeVariants.length > 0 && (
            <Field label="Preview price for">
              <Select value={previewVariant} onChange={event => setPreviewKey(event.target.value)}>
                <option value="">Product base price</option>
                {activeVariants.map(variant => <option key={variant.key} value={variant.key}>{variantLabel(variant)}</option>)}
              </Select>
            </Field>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            {sampleQuantities.map(q => {
              const quote = priceLine(previewProduct, previewVariant, q * 1000, 0, 0);
              return quote ? (
                <span key={q} className="rounded-lg border border-line bg-soft px-2.5 py-1.5 tabular-nums">
                  <strong>{q} {baseUnit}</strong>: {fmt(quote.net)}
                  {quote.savings > 0 && <span className="ml-1 text-accent">(save {fmt(quote.savings)})</span>}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}

      <div className="grid gap-2 rounded-xl border border-line bg-soft p-3 sm:grid-cols-3">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={value.unitSettings.showPackSavings}
            onChange={e => update({ unitSettings: { ...value.unitSettings, showPackSavings: e.target.checked } })}
          />
          Show pack savings
        </label>
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={value.unitSettings.showOfferSuggestions}
            onChange={e => update({ unitSettings: { ...value.unitSettings, showOfferSuggestions: e.target.checked } })}
          />
          Show offer suggestions
        </label>
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={value.unitSettings.customerUnitSelection}
            onChange={e => update({ unitSettings: { ...value.unitSettings, showPackSavings: value.unitSettings.showPackSavings, customerUnitSelection: e.target.checked } })}
          />
          Customer unit selection
        </label>
      </div>
    </div>
  );
}

export function UnitPricingSection({
  isNew,
  currency,
  baseUnit,
  onBaseUnitChange,
  singlePrice,
  onSinglePriceChange,
  singlePurchaseCost,
  openingLoose,
  value,
  onChange,
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-xl border border-line bg-soft p-3 sm:grid-cols-2">
        <Field
          placeholder="15.00"
          label="Single unit selling price"
          type="number"
          min="0"
          step=".01"
          value={singlePrice}
          onChange={e => onSinglePriceChange(e.target.value)}
        />
      </div>
      <SellingUnitsPanel
        isNew={isNew}
        currency={currency}
        baseUnit={baseUnit}
        onBaseUnitChange={onBaseUnitChange}
        singlePrice={singlePrice}
        singlePurchaseCost={singlePurchaseCost}
        openingLoose={openingLoose}
        value={value}
        onChange={onChange}
      />
      <QuantityPricingPanel
        currency={currency}
        baseUnit={baseUnit}
        singlePrice={singlePrice}
        singlePurchaseCost={singlePurchaseCost}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
