import { lazy,Suspense,useEffect,useRef,useState } from 'react';
import { Box,Expand,Minus,Pause,Play,Plus,RotateCcw } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { imageFor } from '../services/api.js';
import { Dialog,Skeleton } from '../components/ui/index.jsx';
import { localName,phrase } from '../utils/kiosk.js';
import { message } from '../store/kiosk.js';

const ModelStage = lazy(() => import('./model-stage.jsx'));
export default function ProductViewer({ product,categories,locale,onClose }) {
  const t = (en,hi) => phrase(locale,en,hi);
  const name = localName(product,locale);
  const image = imageFor(product,categories);
  const [fallback,setFallback] = useState(false);
  const hasModel=!!product.modelPath;
  const hasSpin=(product.spinImages?.length || 0)>1;
  const [mode,setMode]=useState(hasModel?'model':hasSpin?'spin':'preview');
  const kind = fallback && mode==='model' ? 'preview' : mode;
  const stage = useRef(null), action = useRef(null), gesture = useRef(null);
  const [playing,setPlaying] = useState(false);
  const [index,setIndex] = useState(0);
  const [zoom,setZoom] = useState(1);
  const [tilt,setTilt] = useState([0,0]);
  const reduce = useReducedMotion();
  const frames = product.spinImages || [];
  useEffect(() => {
    if (kind !== 'spin' || !playing || reduce) return;
    const timer = setInterval(() => {if(!document.hidden)setIndex(i => (i+1)%frames.length);},180);
    return () => clearInterval(timer);
  },[kind,playing,reduce,frames.length]);
  const step = direction => setIndex(i => (i+direction+frames.length)%frames.length);
  const nudge = direction => kind === 'model' ? action.current?.zoom(direction) : setZoom(value => Math.max(1,Math.min(2.4,value+direction*.2)));
  const reset = () => {setZoom(1);setIndex(0);setTilt([0,0]);action.current?.reset();};
  return <Dialog title={name + ' · '+t('Product view','उत्पाद दृश्य')} wide onClose={onClose}>
    <div ref={stage} className="rounded-2xl border border-line bg-soft p-2 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted"><Box size={17} className="text-accent"/><span>{kind === 'model' ? t('Real 3D model','वास्तविक 3D मॉडल') : kind === 'spin' ? t('360° photo sequence','360° चित्र श्रृंखला') : t('Single-image perspective preview','एक चित्र का परिप्रेक्ष्य दृश्य')}</span>
      {kind === 'model' && (product.modelIllustrative||product.modelSource==='generated') && <span className="status">{product.modelSource==='generated'?t('Approximate AI-generated preview','अनुमानित AI पूर्वावलोकन'):t('Illustrative model','उदाहरण मॉडल')}</span>}</div>
      {fallback && mode==='model' && <p className="mb-2 text-sm text-muted" role="status">{t('3D rendering is unavailable on this device. Showing the product image.','इस डिवाइस पर 3D उपलब्ध नहीं है। उत्पाद का चित्र दिखाया जा रहा है।')}</p>}
      {hasModel && hasSpin && <div className="pills mb-2"><button className={mode==='model'?'active':''} aria-pressed={mode==='model'} onClick={()=>{setMode('model');setPlaying(false);}}>{t('3D model','3D मॉडल')}</button><button className={mode==='spin'?'active':''} aria-pressed={mode==='spin'} onClick={()=>{setMode('spin');setPlaying(false);}}>{t('Photo angles','चित्र कोण')}</button></div>}
      {kind === 'model' ? <Suspense fallback={<Skeleton count={1}/>}><ModelStage src={product.modelPath} playing={playing && !reduce} controlsRef={action} onFallback={() => setFallback(true)} label={name}/></Suspense>
      : <div role="region" aria-label={kind==='spin'?t('Drag to rotate product photos','चित्र घुमाने के लिए खींचें'):name} tabIndex={0} className="relative flex h-[min(48vh,420px)] touch-pan-y items-center justify-center overflow-hidden rounded-xl bg-card [perspective:700px]"
        onKeyDown={event => {if (kind==='spin' && ['ArrowLeft','ArrowRight'].includes(event.key)) {event.preventDefault();step(event.key==='ArrowRight'?1:-1);}}}
        onPointerDown={event => {gesture.current=event.clientX;setPlaying(false);}}
        onPointerMove={event => {
          if (kind==='spin' && gesture.current!==null && Math.abs(event.clientX-gesture.current)>10) {step(event.clientX>gesture.current ? 1 : -1);gesture.current=event.clientX;}
          if (kind==='preview' && !reduce) {const rect=event.currentTarget.getBoundingClientRect();setTilt([(event.clientX-rect.left-rect.width/2)/rect.width*18,(event.clientY-rect.top-rect.height/2)/rect.height*-18]);}
        }} onPointerUp={() => {gesture.current=null;}} onPointerCancel={() => {gesture.current=null;}} onPointerLeave={() => {gesture.current=null;setTilt([0,0]);}}>
          <img className="size-full object-contain motion-safe:transition-transform" src={kind==='spin'?frames[index]:image} alt={name} draggable={false} style={{transform:'rotateY('+tilt[0]+'deg) rotateX('+tilt[1]+'deg) scale('+zoom+')'}}/>
        </div>}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {kind==='spin' && <><button className="secondary" onClick={() => step(-1)}>{t('Previous angle','पिछला कोण')}</button><button className="secondary" onClick={() => step(1)}>{t('Next angle','अगला कोण')}</button></>}
        {kind !== 'preview' && !reduce && <button className="secondary" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={16}/> : <Play size={16}/>} {playing ? t('Pause rotation','घुमाव रोकें') : t('Auto-rotate','स्वतः घुमाएं')}</button>}
        <button className="secondary" aria-label={t('Zoom in','ज़ूम इन')} onClick={() => nudge(1)}><Plus size={17}/></button><button className="secondary" aria-label={t('Zoom out','ज़ूम आउट')} onClick={() => nudge(-1)}><Minus size={17}/></button>
        <button className="secondary" onClick={reset}><RotateCcw size={16}/>{t('Reset view','दृश्य रीसेट करें')}</button>
        {document.fullscreenEnabled && <button className="secondary" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current.requestFullscreen()).catch(error => message(error.message,'error'))}><Expand size={16}/>{t('Fullscreen view','पूर्ण स्क्रीन दृश्य')}</button>}
      </div>
    </div>
    {kind === 'preview' && <p className="text-sm text-muted">{t('This preview tilts the supplied photograph. Only the photographed side is shown.','यह दृश्य दिए गए चित्र को झुकाता है। केवल चित्र वाला हिस्सा दिखता है।')}</p>}
  </Dialog>;
}
