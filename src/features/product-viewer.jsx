import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { Box, Expand, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { imageFor } from '../services/api.js';
import { Dialog } from '../components/ui/index.jsx';
import { StoreSkeleton } from '../components/customer/storefront-visuals.jsx';
import { localName, phrase } from '../utils/kiosk.js';
import { useAnimationQuality } from '../hooks/use-animation-quality.js';
import { message } from '../store/kiosk.js';

const ModelStage = lazy(() => import('./model-stage.jsx'));
const PhotoStage = lazy(() => import('./photo-stage.jsx'));

class ViewerBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onRecover?.();
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export default function ProductViewer({ product, categories, locale, experience, onClose }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const name = localName(product, locale);
  const image = imageFor(product, categories);
  const quality = useAnimationQuality(experience);
  const [fallback, setFallback] = useState(false);
  const hasModel = !!product.modelPath;
  const hasSpin = (product.spinImages?.length || 0) > 1;
  const [mode, setMode] = useState(hasModel ? 'model' : hasSpin ? 'spin' : 'preview');
  const modelUnavailable = !quality.capabilities.webgl || quality.capabilities.legacyChrome || quality.capabilities.saveData;
  const modelFallback = (fallback || modelUnavailable) && mode === 'model';
  const kind = modelFallback ? (hasSpin ? 'spin' : 'preview') : mode;
  const stage = useRef(null), action = useRef(null), gesture = useRef(null);
  const stageVisible = useInView(stage, { amount: 0.1 });
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState([0, 0]);
  const [resetPulse, setResetPulse] = useState(0);
  const reduce = quality.resolved === 'disabled';
  const useWebGLPhoto = kind === 'preview' && !fallback && quality.photo3D;
  const frames = product.spinImages || [];

  useEffect(() => {
    if (kind !== 'spin' || !playing || reduce || !stageVisible) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % frames.length);
    }, 180);
    return () => clearInterval(timer);
  }, [kind, playing, reduce, stageVisible, frames.length]);

  const step = (direction) => setIndex((i) => (i + direction + frames.length) % frames.length);
  const nudge = (direction) =>
    kind === 'model' || useWebGLPhoto
      ? action.current?.zoom(direction)
      : setZoom((value) => Math.max(1, Math.min(2.4, value + direction * 0.2)));
  const reset = () => {
    setZoom(1);
    setIndex(0);
    setTilt([0, 0]);
    setResetPulse((n) => n + 1);
    action.current?.reset();
  };

  return (
    <Dialog fullscreenMobile backLabel={t('Back', 'वापस')} subtitle={t('Interactive 3D view', 'इंटरैक्टिव 3D दृश्य')} title={name} wide onClose={onClose}>
      <motion.div
        ref={stage}
        className="product-viewer-canvas rounded-2xl border border-line bg-soft p-2 sm:p-4"
        initial={reduce ? false : { opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: resetPulse ? [0.985, 1] : 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
          <Box size={17} className="text-accent" />
          <span>
            {kind === 'model'
              ? t('Real 3D model', 'वास्तविक 3D मॉडल')
              : kind === 'spin'
                ? t('360° photo sequence', '360° चित्र श्रृंखला')
                : useWebGLPhoto
                  ? t('Interactive 2.5D preview · Single photo', 'इंटरैक्टिव 2.5D पूर्वावलोकन · एकल चित्र')
                  : t('Single-image perspective preview', 'एक चित्र का परिप्रेक्ष्य दृश्य')}
          </span>
          {kind === 'model' && (product.modelIllustrative || product.modelSource === 'generated') && (
            <span className="status">
              {product.modelSource === 'generated'
                ? t('Approximate AI-generated preview', 'अनुमानित AI पूर्वावलोकन')
                : t('Illustrative model', 'उदाहरण मॉडल')}
            </span>
          )}
        </div>
        {modelFallback && (
          <p className="mb-2 text-sm text-muted" role="status">
            {kind === 'spin'
              ? t('3D rendering is unavailable on this device. Showing the product photos.', 'इस डिवाइस पर 3D उपलब्ध नहीं है। उत्पाद के चित्र दिखाए जा रहे हैं।')
              : t('3D rendering is unavailable on this device. Showing the product image.', 'इस डिवाइस पर 3D उपलब्ध नहीं है। उत्पाद का चित्र दिखाया जा रहा है।')}
          </p>
        )}
        {hasModel && hasSpin && (
          <div className="pills mb-2">
            <button className={mode === 'model' ? 'active' : ''} aria-pressed={mode === 'model'} onClick={() => { setMode('model'); setPlaying(false); }}>
              {t('3D model', '3D मॉडल')}
            </button>
            <button className={mode === 'spin' ? 'active' : ''} aria-pressed={mode === 'spin'} onClick={() => { setMode('spin'); setPlaying(false); }}>
              {t('Photo angles', 'चित्र कोण')}
            </button>
          </div>
        )}
        {kind === 'model' ? (
          <ViewerBoundary
            onRecover={() => setFallback(true)}
            fallback={
              <div className="relative flex h-[min(48vh,420px)] items-center justify-center overflow-hidden rounded-xl bg-card">
                <img className="size-full object-contain" src={image} alt={name} draggable={false} />
              </div>
            }
          >
            <Suspense fallback={<StoreSkeleton type="viewer" count={1} label={t('Loading 3D model…', '3D मॉडल लोड हो रहा है…')}/>}>
              <ModelStage src={product.modelPath} playing={playing && !reduce} controlsRef={action} onFallback={() => setFallback(true)} label={name} />
            </Suspense>
          </ViewerBoundary>
        ) : useWebGLPhoto ? (
          <ViewerBoundary
            onRecover={() => setFallback(true)}
            fallback={
              <div className="relative flex h-[min(48vh,420px)] items-center justify-center overflow-hidden rounded-xl bg-card">
                <img className="size-full object-contain" src={image} alt={name} draggable={false} />
              </div>
            }
          >
            <Suspense fallback={<StoreSkeleton type="viewer" count={1} label={t('Loading preview…', 'पूर्वावलोकन लोड हो रहा है…')}/>}>
              <PhotoStage src={image} label={name} playing={playing && !reduce} quality={quality} controlsRef={action} onFallback={() => setFallback(true)} />
            </Suspense>
          </ViewerBoundary>
        ) : (
          <div
            role="region"
            aria-label={kind === 'spin' ? t('Drag to rotate product photos', 'चित्र घुमाने के लिए खींचें') : name}
            tabIndex={0}
            className="relative flex h-[min(48vh,420px)] touch-pan-y items-center justify-center overflow-hidden rounded-xl bg-card [perspective:700px]"
            onKeyDown={(event) => {
              if (kind === 'spin' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
                event.preventDefault();
                step(event.key === 'ArrowRight' ? 1 : -1);
              }
            }}
            onPointerDown={(event) => { gesture.current = event.clientX; setPlaying(false); }}
            onPointerMove={(event) => {
              if (kind === 'spin' && gesture.current !== null && Math.abs(event.clientX - gesture.current) > 10) {
                step(event.clientX > gesture.current ? 1 : -1);
                gesture.current = event.clientX;
              }
              if (kind === 'preview' && !reduce) {
                const rect = event.currentTarget.getBoundingClientRect();
                setTilt([
                  ((event.clientX - rect.left - rect.width / 2) / rect.width) * 18,
                  ((event.clientY - rect.top - rect.height / 2) / rect.height) * -18,
                ]);
              }
            }}
            onPointerUp={() => { gesture.current = null; }}
            onPointerCancel={() => { gesture.current = null; }}
            onPointerLeave={() => { gesture.current = null; setTilt([0, 0]); }}
          >
            <img
              className="size-full object-contain motion-safe:transition-transform"
              src={kind === 'spin' ? frames[index] : image}
              alt={name}
              draggable={false}
              style={{ transform: `rotateY(${tilt[0]}deg) rotateX(${tilt[1]}deg) scale(${zoom})` }}
            />
          </div>
        )}
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {kind === 'spin' && (
            <>
              <button className="secondary" onClick={() => step(-1)}>{t('Previous angle', 'पिछला कोण')}</button>
              <button className="secondary" onClick={() => step(1)}>{t('Next angle', 'अगला कोण')}</button>
            </>
          )}
          {!reduce && (kind !== 'preview' || useWebGLPhoto) && (
            <button className="secondary" onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? t('Pause rotation', 'घुमाव रोकें') : t('Auto-rotate', 'स्वतः घुमाएं')}
            </button>
          )}
          <button className="secondary" aria-label={t('Zoom in', 'ज़ूम इन')} onClick={() => nudge(1)}><Plus size={17} /></button>
          <button className="secondary" aria-label={t('Zoom out', 'ज़ूम आउट')} onClick={() => nudge(-1)}><Minus size={17} /></button>
          <button className="secondary" onClick={reset}><RotateCcw size={16} />{t('Reset view', 'दृश्य रीसेट करें')}</button>
          {document.fullscreenEnabled && (
            <button
              className="secondary"
              onClick={() =>
                (document.fullscreenElement ? document.exitFullscreen() : stage.current.requestFullscreen())
                  .catch((error) => message(error.message, 'error'))
              }
            >
              <Expand size={16} />{t('Fullscreen view', 'पूर्ण स्क्रीन दृश्य')}
            </button>
          )}
        </div>
      </motion.div>
      {kind === 'preview' && (
        <p className="text-sm text-muted">
          {useWebGLPhoto
            ? t('This interactive 2.5D preview adds subtle depth to the supplied photograph. Only the photographed side is shown.', 'यह इंटरैक्टिव 2.5D दृश्य दिए गए चित्र में हल्की गहराई जोड़ता है। केवल चित्र वाला हिस्सा दिखता है।')
            : t('This preview tilts the supplied photograph. Only the photographed side is shown.', 'यह दृश्य दिए गए चित्र को झुकाता है। केवल चित्र वाला हिस्सा दिखता है।')}
        </p>
      )}
    </Dialog>
  );
}
