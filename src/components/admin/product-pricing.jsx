import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { divider,priceLine } from '../../../Shared/pricing.mjs';
import { paise,moneyNumber } from '../../services/api.js';
import { Field, Select } from '../ui/index.jsx';
import { OfferBadge,RetailPrice } from '../customer/retail-price.jsx';

export function initialProductPricing(row) {
  const current=priceLine(row);
  return {mrp:row.mrp?moneyNumber(row.mrp):'',selling:row.price===undefined?'':moneyNumber(row.pricingMode==='selling'?row.price:current.sellingPrice),
    offerTitle:row.offerTitle||'',offerStart:row.offerStart||'',offerEnd:row.offerEnd||'',inOffer:!!row.inOffer};
}
export function ProductPricing({value,images,currency,onChange}) {
  const [method,setMethod]=useState('selling'),[percentage,setPercentage]=useState('');
  const update=(key,input)=>{
    const next={...value,[key]:input};
    if(method==='percentage'&&next.mrp!==''&&percentage!==''&&key==='mrp')next.selling=moneyNumber(discounted(next.mrp,percentage));
    onChange(next);
  };
  const changePercent=input=>{
    setPercentage(input);
    const next={...value,selling:value.mrp!==''&&input!==''?moneyNumber(discounted(value.mrp,input)):''};
    onChange(next);
  };
  const quote=value.selling===''?null:priceLine({pricingMode:'selling',price:paise(value.selling),mrp:paise(value.mrp)});
  return <section className="grid gap-4 rounded-2xl border border-line bg-soft p-4 lg:grid-cols-[1fr_210px]">
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
        <h3>Pricing and offer</h3>
        <button
          type="button"
          aria-pressed={!!value.inOffer}
          onClick={() => update('inOffer', !value.inOffer)}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${value.inOffer ? 'border-accent bg-tint text-accent' : 'border-line bg-card text-muted hover:border-accent hover:text-ink'}`}
        >
          <Sparkles size={14} />
          <span>{value.inOffer ? 'Added to Offers' : 'Add to Offers'}</span>
        </button>
      </div>
      <Field placeholder="Enter MRP" label="Original MRP" type="number" min="0" step=".01" value={value.mrp} onChange={e=>update('mrp',e.target.value)}/>
      <Field label="Price entry"><Select value={method} onChange={e=>{setMethod(e.target.value);if(e.target.value==='percentage')setPercentage(value.mrp&&value.selling!==''?Math.max(0,Math.round((1-Number(value.selling)/Number(value.mrp))*10000)/100):'');}}><option value="selling">Enter selling price</option><option value="percentage">Calculate from discount %</option></Select></Field>
      <Field placeholder={method === "percentage" ? "Calculated from discount" : "Enter selling price"} label="Selling price" type="number" min="0" max={value.mrp===''?undefined:Number(value.mrp)||undefined} step=".01" required value={value.selling} readOnly={method==='percentage'} onChange={e=>update('selling',e.target.value)}/>
      <Field placeholder={method === "percentage" ? "Enter discount %" : "Calculated from prices"} label="Discount percentage" type="number" min="0" max="100" step=".01" value={method==='percentage'?percentage:quote?.percent??''} readOnly={method!=='percentage'} onChange={e=>changePercent(e.target.value)}/>
      <Field placeholder="Calculated automatically" label="Discount amount / customer savings" type="number" readOnly value={quote?moneyNumber(quote.savings):''}/>
      <Field placeholder="Festive offer" label="Offer title" maxLength={80} value={value.offerTitle} onChange={e=>update('offerTitle',e.target.value)}/>
      <Field hint="15 Dec 2026" label="Offer start date" type="date" value={value.offerStart} onChange={e=>update('offerStart',e.target.value)}/>
      <Field hint="31 Dec 2026" label="Offer expiry date" type="date" min={value.offerStart||undefined} value={value.offerEnd} onChange={e=>update('offerEnd',e.target.value)}/>
      <p className="text-xs text-muted sm:col-span-2">A dated offer uses the entered selling price on its active dates and MRP outside them.</p>
    </div>
    <aside className="relative grid content-start gap-2 overflow-hidden rounded-xl border border-line bg-card p-3">
      <p className="text-xs font-semibold text-muted">Customer price preview</p>
      <div className="relative"><img className="aspect-square w-full rounded-lg bg-surface object-contain" src={images[0]||'/media/daily.svg'} alt="Product preview"/><OfferBadge quote={quote} animated/></div>
      <RetailPrice quote={quote} currency={currency} animated/>
    </aside>
  </section>;
}
function discounted(mrp,percentage) {
  const original=paise(mrp),rate=Math.max(0,Math.min(10000,paise(percentage)));
  return original-divider(original,rate,10000);
}

