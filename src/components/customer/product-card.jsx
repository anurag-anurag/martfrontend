import { priceLine } from '../../../Shared/pricing.mjs';
import { useState } from 'react';
import { motion,useReducedMotion } from 'framer-motion';
import { Heart,Plus,Volume2 } from 'lucide-react';
import { imageFor } from '../../services/api.js';
import { OfferBadge,RetailPrice } from './retail-price.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { cataloguePhotos,phrase,localName } from '../../utils/kiosk.js';

export function ProductCard({product,categories,locale,settings,collection,paused,onOpen,onFavourite,favourites,onSpeak,compact=false,onPhotos,onQuickAdd,priority=false}) {
  const t=(a,b)=>phrase(locale,a,b);
  const [adding,setAdding]=useState(false);
  const name=localName(product,locale),policy=settings.experience;
  const quote=policy.prices?priceLine(product,'',1000,0,0,product.pricingDay):null;
  const saved=favourites.includes(product._id),inStock=product.available>0;
  const images=product.images?.length?cataloguePhotos(product.images):[imageFor(product,categories)];
  const reduced=useReducedMotion();
  const motionEnabled=policy.animations&&policy.animationIntensity>0&&!reduced;
  const add=async()=>{
    setAdding(true);
    try { await onQuickAdd(product); }
    finally { setAdding(false); }
  };
  const addButton=onQuickAdd&&<button type="button" className={compact?'store-quick-add':'card-action card-add'} disabled={!inStock||adding} aria-busy={adding} onClick={add}
    aria-label={t('Add to bag','बैग में जोड़ें')+' · '+name}><Plus size={17}/>{adding?t('Adding…','जोड़ रहे हैं…'):t('Add','जोड़ें')}</button>;
  const narration=policy.voiceAssistant&&policy.productNarration;
  return <motion.article initial={motionEnabled?{opacity:0,y:policy.animationIntensity*.12}:false} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.12}} transition={{duration:.25}} className="product-card showroom-card">
    <div className="product-image showroom-image">
      <ImageCarousel identity={product._id+collection} swipeOnly={compact} priority={priority} autoplay={policy.slideshow&&!paused}
        motionEnabled={motionEnabled} interval={policy.slideshowMs} images={images} name={name} locale={locale}
        onOpen={index=>onPhotos(product,index)}/>
      <OfferBadge quote={quote} locale={locale} animated={motionEnabled}/>
      <span className={'card-availability '+(inStock?'stock-available':'stock-unavailable')}><i/>{inStock?t('In stock','स्टॉक में'):t('Out of stock','स्टॉक में नहीं')}</span>
      {policy.favourites&&<button className={'favourite '+(saved?'selected':'')} aria-pressed={saved} aria-label={saved?t('Remove from favourites','पसंदीदा से हटाएं'):t('Add to favourites','पसंदीदा में जोड़ें')} onClick={()=>onFavourite(product._id)}><Heart size={17} fill={saved?'currentColor':'none'}/></button>}
    </div>
    <div className="showroom-card-body" data-priced={quote ? '' : undefined}>
      <h3 className="showroom-card-title" title={name}><button className="store-card-title" type="button"
        aria-label={(compact?t('Product details','उत्पाद विवरण'):t('View details','विवरण देखें'))+' · '+name} onClick={()=>onOpen(product)}>{name}</button></h3>
      <div className="card-price"><RetailPrice quote={quote} currency={settings.currency} locale={locale} animated={motionEnabled} showSavings={!compact}/></div>
      {compact?addButton:(addButton||narration)&&<div className="card-actions">
        {addButton}
        {narration&&<button type="button" className="card-action" title={t('Read product information','उत्पाद की जानकारी सुनें')} aria-label={t('Read product information','उत्पाद की जानकारी सुनें')+' · '+name} onClick={()=>onSpeak(product)}><Volume2 size={17}/></button>}
      </div>}
    </div>
  </motion.article>;
}
