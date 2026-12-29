import { useLayoutEffect, useRef } from 'react';
import { ArrowUpRight, Volume2 } from 'lucide-react';
import { animateSharedImageOpen } from '../../animations/motion-presets.js';
import { useAppMotion } from './app-motion.jsx';
import { imageFor } from '../../services/api.js';
import { buildProductGallerySlides, localName, phrase } from '../../utils/kiosk.js';
import { Dialog } from '../ui/index.jsx';
import { ImageCarousel } from './image-carousel.jsx';
import { MediaAction } from './media-action.jsx';

export function ProductGallery({product,categories,locale,policy,index,sharedRect=null,onDetails,onView,onSpeak,onClose}) {
  const { profile: motionProfile } = useAppMotion();
  const stageRef = useRef(null);
  const name=localName(product,locale);
  const images=buildProductGallerySlides(product, imageFor(product,categories)).map(s => s.src);
  const t=(en,hi)=>phrase(locale,en,hi);
  useLayoutEffect(() => {
    if (sharedRect && stageRef.current) {
      animateSharedImageOpen(sharedRect, stageRef.current, motionProfile.level);
    }
  }, [product._id]);
  const actionsBar = (
    <div className="store-gallery-actions">
      <button className="primary" type="button" onClick={()=>onDetails(product)}>
        {t('Product details','उत्पाद विवरण')}<ArrowUpRight size={17}/>
      </button>
      {onSpeak&&<button className="secondary" type="button" onClick={()=>onSpeak(product,{imageIndex:index,imageTotal:images.length})}>
        <Volume2 size={17}/>{t('Listen','सुनें')}
      </button>}
      {policy.viewer3D&&<MediaAction availableOnly product={product} locale={locale} onView={onView}/>}
    </div>
  );
  return <Dialog fullscreenMobile backLabel={t('Back','वापस')} subtitle={t('Photos','चित्र')+' ('+images.length+')'} title={name} wide fixedHeader footer={actionsBar} className="store-gallery" onClose={onClose}>
    <div ref={stageRef} className="store-gallery-stage">
      <ImageCarousel detail swipeOnly showFullscreen={false} initialIndex={index} identity={product._id} images={images}
        name={name} locale={locale} motionEnabled={policy.animations&&policy.animationIntensity>0} onSwipeDown={onClose}/>
    </div>
  </Dialog>;
}
