import { priceLine } from '../../../Shared/pricing.mjs';
import { useState } from 'react';
import { Heart,ListPlus,ShoppingBag,Volume2 } from 'lucide-react';
import { imageFor,milli,qty } from '../../services/api.js';
import { Dialog,Field } from '../ui/index.jsx';
import { MediaAction } from './media-action.jsx';
import { RetailPrice } from './retail-price.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { cataloguePhotos,phrase,localName,minimum,displayUnit } from '../../utils/kiosk.js';

export function ProductDetail({product,categories,settings,locale,shopping,profile,toggle,addToList,onAdd,onView,onSpeak,onClose,compact=false}) {
  const policy=settings.experience;
  const t=(a,b)=>phrase(locale,a,b);
  const [variant,setVariant]=useState(product.stock?.base?'':product.variants.find(row=>product.stock?.[row.key])?.key||'');
  const step=minimum(product.unit),stock=product.stock?.[variant||'base']||0;
  const [count,setCount]=useState(Math.min(1,qty(stock))||step);
  const photos=product.images?.length?cataloguePhotos(product.images):[imageFor(product,categories)];
  const quote=policy.prices?priceLine(product,variant,1000,0,0,product.pricingDay):null;
  const changeVariant=value=>{setVariant(value);setCount(Math.min(1,qty(product.stock?.[value||'base']||0))||step);};
  return <Dialog wide fixedHeader className="detail-dialog" title={localName(product,locale)} onClose={onClose}>
    <div className="detail-grid">
      <ImageCarousel detail swipeOnly={compact} identity={product._id} motionEnabled={policy.animations&&policy.animationIntensity>0} images={photos} name={localName(product,locale)} locale={locale}/>
      <div className="detail-info">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <RetailPrice quote={quote} currency={settings.currency} locale={locale} animated={policy.animations}/>
          <span className={'showroom-stock '+(stock?'stock-available':'stock-unavailable')}><i/>{stock?t('In stock','स्टॉक में'):t('Out of stock','स्टॉक में नहीं')}</span>
        </div>
        {!!quote?.savings&&<p className="text-xs font-semibold text-accent">{quote.percent}% {t('OFF','छूट')}{quote.offerTitle?' · '+quote.offerTitle:''}</p>}
        {product.description&&<p className="text-sm leading-relaxed text-muted">{product.description}</p>}
        <p className="text-xs text-muted">{product.sku}{stock?' · '+qty(stock)+' '+displayUnit(product.unit,locale):''}{!compact&&photos.every(src=>src.endsWith('.svg'))?' · '+t('Demo imagery','उदाहरण चित्र'):''}</p>
        {product.variants.length>0&&<Field label={t('Variant','प्रकार')}><select value={variant} onChange={event=>changeVariant(event.target.value)}><option value="">{t('Standard','सामान्य')}</option>{product.variants.map(item=><option key={item.key} value={item.key}>{item.name}</option>)}</select></Field>}
        {shopping&&<form className="detail-buy" onSubmit={event=>{event.preventDefault();onAdd(product,variant,milli(count));}}>
          <Field label={t('Quantity','मात्रा')} type="number" min={step} max={qty(stock)} step={step} required value={count} disabled={!stock} onChange={event=>setCount(event.target.value)}/>
          <button className="primary" disabled={!stock}><ShoppingBag size={17}/>{t('Add to bag','बैग में जोड़ें')}</button>
        </form>}
        <div className="detail-actions">
          {policy.favourites&&<button className="secondary" aria-pressed={profile.favourites.includes(product._id)} onClick={()=>toggle('favourites',product._id)}><Heart size={16}/>{t('Favourite','पसंदीदा')}</button>}
          {shopping&&<button className="secondary" onClick={()=>addToList(product._id,variant,milli(count)||1000)}><ListPlus size={16}/>{t('Add to shopping list','सूची में जोड़ें')}</button>}
          {policy.voiceAssistant&&policy.productNarration&&<button className="secondary" aria-label={t('Read product information','उत्पाद की जानकारी सुनें')} onClick={()=>onSpeak(product)}><Volume2 size={16}/>{t('Listen','सुनें')}</button>}
        </div>
        {policy.viewer3D&&<MediaAction availableOnly={compact} product={product} locale={locale} onView={onView}/>}
      </div>
    </div>
  </Dialog>;
}
