import { useEffect,useRef,useState,useSyncExternalStore } from 'react';
import { AnimatePresence,motion,useInView,useReducedMotion } from 'framer-motion';
import { ChevronLeft,ChevronRight,Expand,Pause,Play,ZoomIn,ZoomOut } from 'lucide-react';
import { phrase,retryDisplayPhoto,smallPhoto } from '../../utils/kiosk.js';
import { message } from '../../store/kiosk.js';

const subscribe=callback=>{document.addEventListener('visibilitychange',callback);return()=>document.removeEventListener('visibilitychange',callback);};
const visiblePage=()=>!document.hidden;
export function timing(identity,interval) {
  let hash=2166136261;
  for(const char of String(identity))hash=Math.imul(hash^char.codePointAt(0),16777619);
  const seed=hash>>>0;
  return {first:Math.min(6000,interval+450)-seed%451,next:Math.min(6000,Math.max(1500,interval+(seed%301)-120))};
}
export function ImageCarousel({images,name,locale='en',identity=name,interval=2500,autoplay=true,motionEnabled=true,detail=false,swipeOnly=false,initialIndex=0,priority=false,onOpen}) {
  const ref=useRef(null),points=useRef(new Map()),gesture=useRef(null),suppress=useRef(false),pinch=useRef(null);
  const visible=useInView(ref,{amount:.3});
  const pageVisible=useSyncExternalStore(subscribe,visiblePage,()=>false);
  const reduced=useReducedMotion();
  const [index,setIndex]=useState(initialIndex),[paused,setPaused]=useState(false),[hover,setHover]=useState(false),[focus,setFocus]=useState(false);
  const [interacting,setInteracting]=useState(false);
  const interaction=useRef(null);
  useEffect(()=>()=>clearTimeout(interaction.current),[]);
  const hold=()=>{setInteracting(true);clearTimeout(interaction.current);interaction.current=setTimeout(()=>setInteracting(false),3500);};
  const [zoom,setZoom]=useState(1),[direction,setDirection]=useState(1),[loaded,setLoaded]=useState('');
  const [failed,setFailed]=useState('');
  const t=(a,b)=>phrase(locale,a,b);
  const total=images.length;
  const image=images[index%total];
  const small=smallPhoto(image);
  const animate=motionEnabled&&!reduced;
  const auto=autoplay&&animate&&!swipeOnly;
  useEffect(()=>{
    if(!auto||paused||interacting||hover||focus||zoom>1||!visible||!pageVisible||total<2||detail)return;
    const {first,next}=timing(identity,interval);
    let timer;
    const advance=()=>{
      setDirection(1);setIndex(current=>(current+1)%total);
      timer=setTimeout(advance,next);
    };
    timer=setTimeout(advance,first);
    return()=>clearTimeout(timer);
  },[auto,paused,interacting,hover,focus,zoom,visible,pageVisible,total,detail,identity,interval]);
  const go=delta=>{hold();setIndex(current=>(current+delta+total)%total);setDirection(Math.sign(delta)||1);setZoom(1);};
  const distance=()=>{
    const [a,b]=points.current.values();
    return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
  };
  const onDown=event=>{
    hold();
    suppress.current=false;
    points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(points.current.size===1)gesture.current={x:event.clientX,y:event.clientY};
    if(detail&&points.current.size===2)pinch.current={distance:distance(),zoom};
    if(event.pointerType==='touch')event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove=event=>{
    if(!points.current.has(event.pointerId))return;
    points.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(detail&&pinch.current?.distance&&points.current.size===2){
      suppress.current=true;
      setZoom(Math.max(1,Math.min(3,pinch.current.zoom*distance()/pinch.current.distance)));
    }
  };
  const activate=()=>{
    if(detail)setZoom(value=>value>1?1:1.8);
    else onOpen?.(index%total);
  };
  const onEnd=event=>{
    if(!pinch.current&&gesture.current){
      const dx=event.clientX-gesture.current.x,dy=event.clientY-gesture.current.y;
      if(Math.abs(dx)>22||Math.abs(dy)>22)suppress.current=true;
      if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)&&total>1&&zoom===1) go(dx<0?1:-1);
      if(swipeOnly&&event.pointerType==='touch'&&!suppress.current){
        suppress.current=true;
        activate();
      }
    }
    points.current.delete(event.pointerId);
    gesture.current=null;
    if(!points.current.size)pinch.current=null;
  };
  return <div ref={ref} className={'carousel-media group relative '+(detail?'rounded-2xl p-1':'size-full')} aria-label={detail?t('Product image gallery','उत्पाद चित्र गैलरी'):undefined}
    onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocus(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocus(false);}}>
    <button type="button" className={'relative block w-full overflow-hidden '+(detail?'detail-main touch-none rounded-xl':'h-full touch-pan-y')} aria-label={detail?t('Toggle image zoom','चित्र बड़ा करें'):name}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={()=>{points.current.clear();gesture.current=null;pinch.current=null;}}
      onKeyDown={event=>{if(total>1&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();go(event.key==='ArrowRight'?1:-1);}}}
      onClick={event=>{if(suppress.current&&event.detail){suppress.current=false;return;}activate();}}>
      {loaded!==image&&<span className="pointer-events-none absolute inset-0 bg-soft motion-safe:animate-pulse" aria-hidden="true"/>}
      <AnimatePresence initial={false} mode="sync" custom={direction}>
        <motion.img key={image} className="absolute inset-0 size-full object-contain" custom={direction} variants={{start:value=>({opacity:0,x:value*9}),end:{opacity:1,x:0},leave:value=>({opacity:0,x:value*-9})}}
          initial={animate?'start':false} animate="end" exit={animate?'leave':undefined} transition={{duration:animate ? .32 : 0}} style={{scale:zoom}} draggable={false} src={image}
          srcSet={small?small+' 640w, '+image+' 1600w':undefined} sizes={detail?'(max-width: 768px) 92vw, 680px':'(max-width: 767px) 48vw, (max-width: 1200px) 49vw, 34vw'} alt={name}
          loading={detail||priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async" onLoad={()=>setLoaded(image)} onError={({currentTarget})=>{
            if (currentTarget.getAttribute('src') === '/media/daily.svg') { setLoaded(image); return; }
            if (small && retryDisplayPhoto(currentTarget,image)) return;
            setFailed(image);
            setLoaded(image);
            currentTarget.removeAttribute('srcset');
            currentTarget.src='/media/daily.svg';
          }}/>
      </AnimatePresence>
      {detail&&(zoom>1?<ZoomOut className="absolute right-3 bottom-3 text-accent"/>:<ZoomIn className="absolute right-3 bottom-3 text-accent"/>)}
    </button>
    {detail&&failed===image&&<p className="store-photo-error" role="status">{t('Photo unavailable','चित्र उपलब्ध नहीं है')}</p>}
    {total>1&&swipeOnly&&<span className="store-image-count" aria-live={detail?'polite':'off'}>{index%total+1} / {total}</span>}
    {total>1&&!swipeOnly&&<>
      <div className="pointer-events-none absolute inset-x-2 top-[43%] z-10 flex justify-between">
        <button type="button" className="carousel-control" onClick={()=>go(-1)} aria-label={t('Previous image','पिछला चित्र')}><ChevronLeft size={17}/></button>
        <button type="button" className="carousel-control" onClick={()=>go(1)} aria-label={t('Next image','अगला चित्र')}><ChevronRight size={17}/></button>
      </div>
      {!detail&&<div className="absolute inset-x-7 bottom-0 flex items-center justify-center gap-0.5">
        {images.map((src,i)=><button key={src+i} className="grid size-6 place-items-center" aria-label={t('Image','चित्र')+' '+(i+1)} aria-pressed={i===index%total} onClick={()=>go(i-index)}><i className={'size-1.5 rounded-full ring-1 ring-black/15 '+(i===index%total?'bg-accent':'bg-white/95')}/></button>)}
      </div>}
      {auto&&!detail&&<button type="button" className="carousel-control absolute right-2 bottom-2" onClick={()=>setPaused(!paused)} aria-label={paused?t('Play slideshow','चित्र चलाएं'):t('Pause slideshow','चित्र रोकें')}>{paused?<Play size={14}/>:<Pause size={14}/>}</button>}
      {detail&&<div className="photo-picker detail-thumbnails">{images.map((src,i)=><button key={src+i} onClick={()=>go(i-index)} aria-pressed={i===index%total}><img src={smallPhoto(src)||src} loading="lazy" onError={({currentTarget})=>retryDisplayPhoto(currentTarget,src)} alt={t('Photo','चित्र')+' '+(i+1)}/></button>)}</div>}
    </>}
    {detail&&!swipeOnly&&document.fullscreenEnabled&&<button className="secondary min-h-9 mt-2" type="button" onClick={()=>(document.fullscreenElement?document.exitFullscreen():ref.current.requestFullscreen()).catch(error=>message(error.message,'error'))}><Expand size={17}/>{t('Fullscreen gallery','पूर्ण स्क्रीन गैलरी')}</button>}
  </div>;
}
