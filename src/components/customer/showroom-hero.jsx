import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { slides } from '../../constants/catalogue.js';
import { localName, phrase } from '../../utils/kiosk.js';
import { resolveBackendUrl } from '../../services/runtime.js';
import { CampaignArtwork } from './campaign-artwork.jsx';

function ShowroomArtwork({ photo, artwork, artKey, language, onOpen }) {
  const [failedPhoto, setFailedPhoto] = useState(null);
  const rawUploaded = photo?.images?.find(src => src.startsWith('/uploads/'));
  const uploaded = rawUploaded ? resolveBackendUrl(rawUploaded) : '';
  if (artwork) return <div className="store-hero-art store-hero-campaign">
    <CampaignArtwork artwork={artwork} className="store-hero-image" highPriority/>
  </div>;
  if (uploaded && uploaded !== failedPhoto) {
    const name = localName(photo, language);
    return <button type="button" className="store-hero-art store-hero-product" onClick={() => onOpen(photo)}
      aria-label={phrase(language, 'View details', 'विवरण देखें') + ' · ' + name}>
      <img className="store-hero-image" src={uploaded} alt={name} width={1080} height={603}
        fetchPriority="high" onError={() => setFailedPhoto(uploaded)}/>
    </button>;
  }
  const collection = artKey === 'best-sellers' ? 'jewellery' : artKey === 'cosmetics' ? 'cosmetics' : null;
  const root = '/media/storefront/';
  if (collection) return <picture className="store-hero-art store-hero-default">
    <source type="image/webp" srcSet={root + collection + '-small.webp 640w, ' + root + collection + '.webp 880w'} sizes="(max-width: 759px) 94vw, 56vw"/>
    <img className="store-hero-image" src={root + collection + '.jpg'} alt="" width={880} height={582} fetchPriority="high" decoding="async"/>
  </picture>;
  const classic = root + 'beauty';
  return <picture className="store-hero-art store-hero-default">
    <source media="(max-width: 759px)" type="image/webp" srcSet={classic + '-mobile.webp'}/>
    <source media="(max-width: 759px)" srcSet={classic + '-mobile.jpg'}/>
    <source media="(max-width: 1024px)" type="image/webp" srcSet={classic + '-tablet.webp'}/>
    <source media="(max-width: 1024px)" srcSet={classic + '-tablet.jpg'}/>
    <source type="image/webp" srcSet={classic + '-wide.webp'}/>
    <img className="store-hero-image" src={classic + '.jpg'} alt="" width={1536} height={1024} fetchPriority="high" decoding="async"/>
  </picture>;
}

export function ShowroomHero({
  policy,
  language,
  slide,
  onSelectSlide,
  setPaused,
  browse,
  storeName,
  photo,
  artwork,
  quality,
  reduced,
  onOpen,
}) {
  const t = (a, b) => phrase(language, a, b);
  const promotions = policy.promotions && policy.prices;
  const available = policy.offers ? slides : slides.slice(0, 2);
  const item = available[promotions ? slide % available.length : 0];
  const hi = language === 'hi' ? 1 : 0;
  const motionOn = policy.animations && !reduced && policy.animationIntensity > 0 && quality?.resolved !== 'disabled';
  const title = item.title[hi], accent = item.accent[hi];
  const swipeStart = useRef(null);

  return (
    <section
      className="showroom-hero retail-hero isolate min-w-0 overflow-hidden"
      aria-label={t('Store highlights', 'दुकान की खास बातें')}
      onPointerDown={(event) => {
        if (event.pointerType === 'touch' && available.length > 1) {
          swipeStart.current = { x: event.clientX, y: event.clientY };
        }
      }}
      onPointerUp={(event) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || available.length <= 1 || !promotions) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          const cur = slide % available.length;
          onSelectSlide?.((cur + (dx < 0 ? 1 : -1) + available.length) % available.length);
        }
      }}
      onPointerCancel={() => { swipeStart.current = null; }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="showroom-hero-copy retail-hero-copy flex min-w-0 flex-col justify-center">
        <span className="showroom-kicker">
          <span aria-hidden="true" /> {storeName}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={(promotions ? slide : 0) + language}
            initial={motionOn ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={motionOn ? { opacity: 0, y: -4 } : undefined}
            transition={{ duration: motionOn ? 0.18 : 0 }}
          >
            <h1 aria-label={title + ' ' + accent}>
              <span>{title}</span>
              <em>{accent}</em>
            </h1>
            <p>{item.description[hi]}</p>
            <div className="retail-hero-actions flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <button type="button" className="showroom-cta" onClick={() => browse(item.mode)}>
                {item.action[hi]}<ArrowUpRight size={17} aria-hidden="true"/>
              </button>
              <a className="retail-hero-secondary inline-flex min-h-11 items-center gap-1.5 font-semibold" href="#categories">
                {t('Shop by category', 'श्रेणी से खरीदें')}<ArrowDown size={14} aria-hidden="true"/>
              </a>
            </div>
          </motion.div>
        </AnimatePresence>
        {promotions && <div className="retail-hero-pagination flex items-center" role="group" aria-label={t('Store highlights slides', 'दुकान की झलकियाँ')}>
          {available.map((entry, index) => <button key={entry.mode} type="button"
            aria-label={t('Show highlight', 'झलक दिखाएं') + ' ' + (index + 1) + ' · ' + entry.action[hi]}
            aria-pressed={item === entry} onClick={() => onSelectSlide(index)}><span aria-hidden="true"/></button>)}
        </div>}
      </div>
      <div className="showroom-hero-visual">
        <ShowroomArtwork photo={photo} artwork={policy.promotions ? artwork : null} artKey={item.art} language={language} onOpen={onOpen}/>
      </div>
    </section>
  );
}
