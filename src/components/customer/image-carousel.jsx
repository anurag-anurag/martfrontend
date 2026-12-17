import { useEffect,useRef,useState,useSyncExternalStore } from 'react';
import { AnimatePresence,motion,useInView,useReducedMotion } from 'framer-motion';
import { Check,ChevronLeft,ChevronRight,Expand,ZoomIn,ZoomOut } from 'lucide-react';
import { StoreShimmer } from './storefront-visuals.jsx';
import { photoSrcSet,photoVariant,phrase } from '../../utils/kiosk.js';
import { message } from '../../store/kiosk.js';

const subscribe=callback=>{document.addEventListener('visibilitychange',callback);return()=>document.removeEventListener('visibilitychange',callback);};
const visiblePage=()=>!document.hidden;
const withoutVisibilitySubscription = () => () => {};
const offscreen = { current: null };
export function timing(identity,interval) {
  const key=String(identity);
  let hash=2166136261;
  for(const char of key)hash=Math.imul(hash^char.codePointAt(0),16777619);
  const tailHash=parseInt(key.slice(18,24).replace(/[^a-f0-9]/gi,''),16)||0;
  const seed=(hash>>>0)^Math.imul(tailHash||17,2654435761);
  const slot=((seed>>>0)%8)*145;
  const first=Math.max(1150,Math.min(6000,interval+380)-slot);
  const next=Math.min(6000,Math.max(1500,interval+(seed%320)-140));
  return {first,next};
}
import { measurementActive, monitorDuration } from '../../services/measurement.js';

export function ImageCarousel({images,slideMeta=null,activeIndex,onIndexChange,name,locale='en',identity=name,interval=2500,autoplay=true,motionEnabled=true,detail=false,swipeOnly=false,showFullscreen=true,initialIndex=0,priority=false,overlay=null,detailActions=null,onOpen,onSwipeDown}) {
  const ref=useRef(null),imgRef=useRef(null),thumbBarRef=useRef(null),points=useRef(new Map()),gesture=useRef(null),suppress=useRef(false),pinch=useRef(null),panStart=useRef(null);
  const reduced=useReducedMotion();
  const animate=motionEnabled&&!reduced;
  const controlled=typeof activeIndex==='number';
  const auto=autoplay&&animate&&!detail&&!controlled&&images.length>1;
  const visible=useInView(auto?ref:offscreen,{amount:.3});
  const pageVisible=useSyncExternalStore(auto?subscribe:withoutVisibilitySubscription,visiblePage,()=>false);
  const [internalIndex,setInternalIndex]=useState(initialIndex),[hover,setHover]=useState(false),[focus,setFocus]=useState(false);
  const total=images.length||1;
  const index=controlled?((activeIndex%total)+total)%total:((internalIndex%total)+total)%total;
  const [interacting,setInteracting]=useState(false);
  const interaction=useRef(null);
  useEffect(()=>()=>clearTimeout(interaction.current),[]);
  const hold=()=>{if(!auto)return;setInteracting(true);clearTimeout(interaction.current);interaction.current=setTimeout(()=>setInteracting(false),3500);};
  const [zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0}),[direction,setDirection]=useState(1),[loadedUrls,setLoadedUrls]=useState(()=>new Set());
  const [failed,setFailed]=useState('');
  const t=(a,b)=>phrase(locale,a,b);
  const image=images[index];
  const responsiveSet=photoSrcSet(image);
  const cardFallback=detail?photoVariant(image,800):photoVariant(image,480);
  const activeImage=image;
  const isLoaded=activeImage?.startsWith('blob:')||activeImage?.startsWith('data:')||loadedUrls.has(activeImage);
  const showShimmer=total>1&&!detail ? loadedUrls.size===0 : !isLoaded&&failed!==activeImage;
  const markLoaded=src=>{if(!src)return;setLoadedUrls(prev=>prev.has(src)?prev:new Set(prev).add(src));};
  const galleryStart=useRef(null);
  useEffect(()=>{
    if(images.length<=1)return;
    const width=detail?800:480;
    const nextUrl=images[(index+1)%images.length];
    const preload=url=>{
      if(!url||loadedUrls.has(url))return;
      const pre=new window.Image();
      pre.decoding='async';
      pre.onload=()=>markLoaded(url);
      pre.src=photoVariant(url,width);
    };
    preload(nextUrl);
    if(visible||detail)images.forEach(preload);
  },[images,index,detail,visible]);
  useEffect(()=>{
    if(!detail||!thumbBarRef.current)return;
    const activeBtn=thumbBarRef.current.querySelector('[aria-pressed="true"]');
    activeBtn?.scrollIntoView?.({block:'nearest',inline:'center',behavior:reduced?'auto':'smooth'});
  },[index,detail,reduced]);
  useEffect(()=>{
    const el=imgRef.current;
    if(el?.complete&&el.naturalWidth>0)markLoaded(activeImage);
  },[activeImage]);
  const handleImageLoad=()=>markLoaded(activeImage);
  useEffect(()=>{if(detail&&measurementActive())galleryStart.current=performance.now();},[detail]);
  useEffect(()=>{
    if(galleryStart.current!==null&&isLoaded){
      monitorDuration('gallery',performance.now()-galleryStart.current);
      galleryStart.current=null;
    }
  },[isLoaded]);
  useEffect(()=>{
    if(!auto||interacting||hover||focus||zoom>1||!visible||!pageVisible)return;
    const {first,next}=timing(identity,interval);
    let timer;
    const advance=()=>{
      setDirection(1);setInternalIndex(current=>(current+1)%total);
      timer=setTimeout(advance,next);
    };
    timer=setTimeout(advance,first);
    return()=>clearTimeout(timer);
  },[auto,interacting,hover,focus,zoom,visible,pageVisible,identity,interval,total]);
  const advanceTo=nextIndex=>{const target=((nextIndex%total)+total)%total;if(controlled)onIndexChange?.(target);else setInternalIndex(target);};
  const go=delta=>{hold();advanceTo(index+delta);setDirection(Math.sign(delta)||1);setZoom(1);setPan({x:0,y:0});};
  const distance=()=>{
    const [a,b]=points.current.values();
    return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
  };
  const clampPan=(nx,ny,nextZoom=zoom)=>{
    const maxOffset=Math.max(0,(nextZoom-1)*115);
    return {x:Math.max(-maxOffset,Math.min(maxOffset,nx)),y:Math.max(-maxOffset,Math.min(maxOffset,ny))};
  };
  const onDown=event=>{
    hold();
    suppress.current=false;
    points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(points.current.size===1){
      gesture.current={x:event.clientX,y:event.clientY};
      if(detail&&zoom>1)panStart.current={x:event.clientX-pan.x,y:event.clientY-pan.y};
    }
    if(detail&&points.current.size===2){
      panStart.current=null;
      pinch.current={distance:distance(),zoom};
    }
    if(detail&&event.pointerType==='touch')event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove=event=>{
    if(!points.current.has(event.pointerId))return;
    points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(detail&&pinch.current?.distance&&points.current.size===2){
      suppress.current=true;
      const nextZoom=Math.max(1,Math.min(3,pinch.current.zoom*distance()/pinch.current.distance));
      setZoom(nextZoom);
      if(nextZoom<=1.02)setPan({x:0,y:0});
      return;
    }
    if(detail&&zoom>1&&panStart.current&&points.current.size===1){
      const dx=event.clientX-gesture.current.x,dy=event.clientY-gesture.current.y;
      if(Math.hypot(dx,dy)>5)suppress.current=true;
      setPan(clampPan(event.clientX-panStart.current.x,event.clientY-panStart.current.y));
    }
  };
  const activate=()=>{
    if(detail){
      setZoom(value=>{
        const next=value>1?1:1.85;
        if(next===1)setPan({x:0,y:0});
        return next;
      });
    } else onOpen?.(index%total);
  };
  const onEnd=event=>{
    if(!pinch.current&&gesture.current){
      const dx=event.clientX-gesture.current.x,dy=event.clientY-gesture.current.y;
      if(Math.abs(dx)>22||Math.abs(dy)>22)suppress.current=true;
      if(zoom===1){
        if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)&&total>1) go(dx<0?1:-1);
        else if(dy>74&&Math.abs(dy)>Math.abs(dx)*1.35&&onSwipeDown){ suppress.current=true; onSwipeDown(); }
      }
      if(swipeOnly&&event.pointerType==='touch'&&!suppress.current){
        suppress.current=true;
        activate();
      }
    }
    points.current.delete(event.pointerId);
    gesture.current=null;
    panStart.current=null;
    if(!points.current.size)pinch.current=null;
  };
  return <div ref={ref} className={'carousel-media group relative '+(detail?'rounded-2xl p-1':'size-full')} data-zoomed={zoom>1?'true':undefined} data-slide-index={!detail?index%total:undefined} data-slide-total={!detail?total:undefined} aria-label={detail?t('Product image gallery','उत्पाद चित्र गैलरी'):undefined}
    onPointerEnter={auto?event=>{if(event.pointerType==='mouse')setHover(true);}:undefined} onPointerLeave={auto?event=>{if(event.pointerType==='mouse')setHover(false);}:undefined}
    onFocusCapture={auto?event=>setFocus(event.target.matches(':focus-visible')):undefined} onBlurCapture={auto?event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocus(false);}:undefined}>
    <button type="button" className={'relative block w-full overflow-hidden '+(detail?'detail-main touch-none rounded-xl':'h-full touch-pan-y')} aria-label={detail?t('Toggle image zoom','चित्र बड़ा करें'):name}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={()=>{points.current.clear();gesture.current=null;pinch.current=null;panStart.current=null;}}
      onKeyDown={event=>{if(total>1&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();go(event.key==='ArrowRight'?1:-1);}}}
      onClick={event=>{if(suppress.current&&event.detail){suppress.current=false;return;}activate();}}>
      {showShimmer&&<StoreShimmer className="store-photo-shimmer"/>}
      {!detail && total <= 1 ? (
        <img
          ref={imgRef}
          className="relative z-[1] block size-full object-contain object-center"
          draggable={false}
          src={cardFallback}
          srcSet={responsiveSet}
          sizes="(max-width: 640px) 46vw, (max-width: 1023px) 30vw, 240px"
          alt={name}
          loading={priority?'eager':'lazy'}
          fetchPriority={priority?'high':undefined}
          decoding="async"
          onLoad={handleImageLoad}
          onError={event=>{setFailed(activeImage);markLoaded(activeImage);if(!event.currentTarget.src.endsWith('/media/daily.svg')){event.currentTarget.removeAttribute('srcset');event.currentTarget.src='/media/daily.svg';}}}
        />
      ) : (
        <AnimatePresence initial={false} mode="sync" custom={direction}>
          <motion.img ref={imgRef} key={activeImage} className="carousel-slide-img block size-full object-contain object-center" custom={direction} variants={detail?{start:value=>({opacity:0,x:value*9}),end:{opacity:1,x:0},leave:value=>({opacity:0,x:value*-9})}:{start:{opacity:0},end:{opacity:1},leave:{opacity:0}}}
            initial={animate?'start':false} animate="end" exit={animate?'leave':undefined} transition={{duration:animate ? .16 : 0}} style={{scale:zoom,x:pan.x,y:pan.y}} draggable={false} src={cardFallback}
            srcSet={responsiveSet} sizes={detail?'(max-width: 768px) 92vw, 680px':'(max-width: 640px) 46vw, (max-width: 1023px) 30vw, 240px'} alt={name}
            loading={detail||priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async" onLoad={handleImageLoad} onError={event=>{setFailed(activeImage);markLoaded(activeImage);if(!event.currentTarget.src.endsWith('/media/daily.svg')){event.currentTarget.removeAttribute('srcset');event.currentTarget.src='/media/daily.svg';}}}/>
        </AnimatePresence>
      )}
      {detail&&(zoom>1?<ZoomOut className="absolute right-3 bottom-3 text-accent"/>:<ZoomIn className="absolute right-3 bottom-3 text-accent"/>)}
      {total>1&&detail&&swipeOnly&&<span className="store-image-count" aria-live="polite">{index%total+1} / {total}</span>}
      {detail&&overlay}
    </button>
    {detail&&failed===activeImage&&<p className="store-photo-error" role="status">{t('Photo unavailable','चित्र उपलब्ध नहीं है')}</p>}
    {total>1&&!detail&&<span className="sr-only">{index%total+1} / {total}</span>}
    {total>1&&!swipeOnly&&detail&&<>
      <div className="pointer-events-none absolute inset-x-2 top-[43%] z-10 flex justify-between">
        <button type="button" className="carousel-control" onClick={()=>go(-1)} aria-label={t('Previous image','पिछला चित्र')}><ChevronLeft size={17}/></button>
        <button type="button" className="carousel-control" onClick={()=>go(1)} aria-label={t('Next image','अगला चित्र')}><ChevronRight size={17}/></button>
      </div>
    </>}
    {total>1&&detail&&<div ref={thumbBarRef} className="detail-thumbnails" role="group" aria-label={t('Photos','चित्र')}>
      {images.map((src,i)=>{
        const meta=slideMeta?.[i];
        const pressed=i===index;
        const thumbLabel=meta?.label ? (meta.outOfStock ? `${meta.label} (${t('Out of stock','स्टॉक में नहीं')})` : meta.label) : `${t('Photo','चित्र')} ${i+1}`;
        return <button key={(meta?.key||src)+'::'+i} type="button" onClick={()=>go(i-index)} aria-pressed={pressed} data-out={meta?.outOfStock?'true':undefined} title={thumbLabel} aria-label={thumbLabel}>
          <img src={photoVariant(src, 320)} loading="lazy" draggable={false} width={52} height={52} alt={thumbLabel}/>
          {pressed&&meta?.variantKey&&<span className="detail-thumb-check" aria-hidden="true"><Check size={10} strokeWidth={3}/></span>}
          {meta?.outOfStock&&<span className="detail-thumb-out" aria-hidden="true">{t('Out','नहीं')}</span>}
        </button>;
      })}
    </div>}
    {detail&&((showFullscreen&&document.fullscreenEnabled)||detailActions)&&<div className="detail-gallery-actions">
      {showFullscreen&&document.fullscreenEnabled&&<button className="detail-icon-button detail-fullscreen" type="button" aria-label={t('Fullscreen gallery','पूर्ण स्क्रीन गैलरी')} title={t('Fullscreen gallery','पूर्ण स्क्रीन गैलरी')} onClick={()=>(document.fullscreenElement?document.exitFullscreen():ref.current.requestFullscreen()).catch(error=>message(error.message,'error'))}><Expand size={18}/></button>}
      {detailActions}
    </div>}
  </div>;
}
