import { priceLine } from '../../../Shared/pricing.mjs';
import { motion,useReducedMotion } from 'framer-motion';
import { ArrowUpRight,Heart,Volume2 } from 'lucide-react';
import { imageFor } from '../../services/api.js';
import { MediaAction } from './media-action.jsx';
import { OfferBadge,RetailPrice } from './retail-price.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { cataloguePhotos,phrase,localName } from '../../utils/kiosk.js';

export function ProductCard({product,categories,locale,settings,collection,paused,onOpen,onFavourite,favourites,onView,onSpeak}) {
  const t=(a,b)=>phrase(locale,a,b);
  const name=localName(product,locale),policy=settings.experience;
  const quote=policy.prices?priceLine(product,'',1000,0,0,product.pricingDay):null;
  const saved=favourites.includes(product._id),inStock=product.available>0;
  const images=product.images?.length?cataloguePhotos(product.images):[imageFor(product,categories)];
  const reduced=useReducedMotion();
  const motionEnabled=policy.animations&&policy.animationIntensity>0&&!reduced;
  return <motion.article initial={motionEnabled?{opacity:0,y:policy.animationIntensity*.12}:false} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.12}} transition={{duration:.25}} className="product-card showroom-card">
    <div className="product-image showroom-image">
      <ImageCarousel identity={product._id+collection} autoplay={policy.slideshow&&!paused} motionEnabled={motionEnabled} interval={policy.slideshowMs} images={images} name={name} locale={locale} onOpen={()=>onOpen(product)}/>
      <OfferBadge quote={quote} locale={locale} animated={motionEnabled}/>
      <span className={'card-availability '+(inStock?'stock-available':'stock-unavailable')}><i/>{inStock?t('In stock','स्टॉक में'):t('Out of stock','स्टॉक में नहीं')}</span>
      {policy.favourites&&<button className={'favourite '+(saved?'selected':'')} aria-pressed={saved} aria-label={saved?t('Remove from favourites','पसंदीदा से हटाएं'):t('Add to favourites','पसंदीदा में जोड़ें')} onClick={()=>onFavourite(product._id)}><Heart size={17} fill={saved?'currentColor':'none'}/></button>}
    </div>
    <div className="showroom-card-body">
      <h3 className="showroom-card-title" title={name}>{name}</h3>
      <div className="card-price"><RetailPrice quote={quote} currency={settings.currency} locale={locale} animated={motionEnabled}/></div>
      <div className="card-actions">
        <button className="card-action card-details" aria-label={t('View details','विवरण देखें')+' · '+name} onClick={()=>onOpen(product)}><span>{t('Details','विवरण')}</span><ArrowUpRight size={14}/></button>
        {policy.voiceAssistant&&policy.productNarration&&<button className="card-action" title={t('Read product information','उत्पाद की जानकारी सुनें')} aria-label={t('Read product information','उत्पाद की जानकारी सुनें')+' · '+name} onClick={()=>onSpeak(product)}><Volume2 size={17}/></button>}
        {policy.viewer3D&&<MediaAction compact product={product} locale={locale} onView={onView}/>}
      </div>
    </div>
  </motion.article>;
}
