import { ArrowUpRight } from 'lucide-react';
import { imageFor } from '../../services/api.js';
import { cataloguePhotos, localName, phrase } from '../../utils/kiosk.js';
import { Dialog } from '../ui/index.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { MediaAction } from './media-action.jsx';

export function ProductGallery({product,categories,locale,policy,index,onDetails,onView,onClose}) {
  const name=localName(product,locale);
  const images=product.images?.length ? cataloguePhotos(product.images) : [imageFor(product,categories)];
  const t=(en,hi)=>phrase(locale,en,hi);
  return <Dialog title={name} wide fixedHeader className="store-gallery" onClose={onClose}>
    <ImageCarousel detail swipeOnly initialIndex={index} identity={product._id} images={images}
      name={name} locale={locale} motionEnabled={policy.animations&&policy.animationIntensity>0}/>
    <div className="store-gallery-actions">
      <button className="primary" type="button" onClick={()=>onDetails(product)}>
        {t('Product details','उत्पाद विवरण')}<ArrowUpRight size={17}/>
      </button>
      {policy.viewer3D&&<MediaAction availableOnly product={product} locale={locale} onView={onView}/>}
    </div>
  </Dialog>;
}
