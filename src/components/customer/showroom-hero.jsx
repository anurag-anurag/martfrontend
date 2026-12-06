import { AnimatePresence,motion } from 'framer-motion';
import { ArrowUpRight,ChevronLeft,ChevronRight,Pause,Play } from 'lucide-react';
import { RevealWords } from '../../animations/reveal.jsx';
import { slides } from '../../constants/catalogue.js';
import { localName,phrase,retryDisplayPhoto,smallPhoto } from '../../utils/kiosk.js';

export function ShowroomHero({policy,language,slide,setSlide,paused,setPaused,playing,setPlaying,browse,photo,reduced,onOpen}) {
  const t=(a,b)=>phrase(language,a,b);
  const promotions=policy.promotions&&policy.prices;
  const available=policy.offers?slides:slides.slice(0,2);
  const item=available[promotions?slide%available.length:0];
  const hi=language==='hi'?1:0;
  const motionOn=policy.animations&&!reduced&&policy.animationIntensity>0;
  const photoSrc=photo?.images.find(src=>src.startsWith('/uploads/'));
  const small=smallPhoto(photoSrc);
  const title=item.title[hi],accent=item.accent[hi];
  return <section className="showroom-hero" aria-label={t('Store highlights','दुकान की खास बातें')} onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
    onFocusCapture={()=>setPaused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setPaused(false);}}>
    <div className="showroom-hero-copy">
      <span className="showroom-kicker"><span aria-hidden="true"/> {t('SMARTMART DIGITAL SHOWROOM','स्मार्टमार्ट डिजिटल शोरूम')}</span>
      <AnimatePresence mode="wait" initial={false}><motion.div key={(promotions?slide:0)+language} initial={motionOn?{opacity:0,y:8}:false} animate={{opacity:1,y:0}} exit={motionOn?{opacity:0,y:-5}:undefined} transition={{duration:motionOn ? .2 : 0}}>
        <h1 aria-label={title+' '+accent}><RevealWords text={title} enabled={motionOn} intensity={policy.animationIntensity}/><br/><em><RevealWords text={accent} enabled={motionOn} intensity={policy.animationIntensity}/></em></h1>
        <p>{item.description[hi]}</p>
        <button className="showroom-cta" onClick={()=>browse(item.mode)}>{item.action[hi]}<ArrowUpRight size={18}/></button>
      </motion.div></AnimatePresence>
    </div>
    {photoSrc?<button onClick={()=>onOpen(photo)} className="showroom-hero-photo" aria-label={t('View details','विवरण देखें')+' · '+localName(photo,language)}>
      <img key={photoSrc} src={photoSrc} srcSet={small?small+' 640w, '+photoSrc+' 1600w':undefined} sizes="(min-width:640px) 44vw, 90vw" alt={localName(photo,language)} width={640} height={330}
        onError={({currentTarget})=>{
          if (currentTarget.getAttribute('src') === '/media/hero.svg' || small && retryDisplayPhoto(currentTarget,photoSrc)) return;
          currentTarget.removeAttribute('srcset');
          currentTarget.src='/media/hero.svg';
        }}/><span>{localName(photo,language)} <ArrowUpRight size={14}/></span>
    </button>:<div className="showroom-vignette" aria-hidden="true">
      <img src="/media/hero.svg" alt=""/><img className="floating-object showroom-object one" src="/media/jewellery.svg" alt=""/><img className="floating-object showroom-object two" src="/media/plastic.svg" alt=""/>
    </div>}
    {promotions&&<nav className="showroom-hero-tools" aria-label={t('Promotion controls','प्रचार नियंत्रण')}>
      {motionOn&&<button type="button" aria-label={playing?t('Pause promotions','प्रचार रोकें'):t('Play promotions','प्रचार चलाएं')} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={15}/>:<Play size={15}/>}</button>}
      <button type="button" aria-label={t('Previous highlight','पिछली खास बात')} onClick={()=>setSlide(value=>(value+available.length-1)%available.length)}><ChevronLeft size={18}/></button>
      <button type="button" aria-label={t('Next highlight','अगली खास बात')} onClick={()=>setSlide(value=>(value+1)%available.length)}><ChevronRight size={18}/></button>
    </nav>}
    <span className="sr-only" aria-live={paused?'polite':'off'}>{title} {accent}</span>
  </section>;
}
