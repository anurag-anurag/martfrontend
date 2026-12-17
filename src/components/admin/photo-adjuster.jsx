import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  Maximize2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Dialog, reprocessPhoto } from '../ui/index.jsx';
import { message } from '../../store/kiosk.js';

export function CameraCaptureDialog({ onCapture, onFallbackFile, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const stop = () => {
      streamRef.current?.getTracks?.().forEach(track => track.stop());
      streamRef.current = null;
    };
    navigator.mediaDevices?.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false,
    }).then(stream => {
      if (!active) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      setReady(true);
    }).catch(() => {
      if (active) setError('Camera access was blocked or unavailable. Use device upload instead.');
    });
    return () => { active = false; stop(); };
  }, []);

  const snap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `product-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture(file);
      onClose();
    }, 'image/jpeg', 0.93);
  };

  return (
    <Dialog title="Capture product photo" onClose={onClose}>
      <div className="grid gap-3">
        {error ? (
          <p className="rounded-xl border border-line bg-soft p-3 text-sm text-muted">{error}</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-black">
            <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={() => { onClose(); onFallbackFile(); }}>Choose file instead</button>
          {!error && <button type="button" className="primary" disabled={!ready} onClick={snap}><Camera size={16}/>Capture photo</button>}
        </div>
      </div>
    </Dialog>
  );
}

const DEFAULT_ADJUST = {
  mode: 'auto',
  rotate: 0,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function PhotoAdjustDialog({ imagePath, quality, onApplied, onClose }) {
  const originalUrl = '/api/v1/admin/uploads/original?path=' + encodeURIComponent(imagePath);
  const [adjust, setAdjust] = useState(DEFAULT_ADJUST);
  const [busy, setBusy] = useState(false);
  const dragRef = useRef(null);

  const nudge = (dx, dy) => setAdjust(current => ({
    ...current,
    mode: 'manual',
    offsetX: clamp(Math.round((current.offsetX + dx) * 100) / 100, -0.42, 0.42),
    offsetY: clamp(Math.round((current.offsetY + dy) * 100) / 100, -0.42, 0.42),
  }));

  const stepZoom = delta => setAdjust(current => ({
    ...current,
    mode: 'manual',
    zoom: clamp(Math.round((current.zoom + delta) * 100) / 100, 0.7, 2.2),
  }));

  const rotateBy = delta => setAdjust(current => ({
    ...current,
    mode: current.mode === 'original' ? 'original' : 'manual',
    rotate: (((current.rotate + delta) % 360) + 360) % 360,
  }));

  const onPointerDown = event => {
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ox: adjust.offsetX,
      oy: adjust.offsetY,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = event => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = (event.clientX - drag.x) / 220;
    const dy = (event.clientY - drag.y) / 220;
    setAdjust(current => ({
      ...current,
      mode: 'manual',
      offsetX: clamp(Math.round((drag.ox + dx) * 1000) / 1000, -0.42, 0.42),
      offsetY: clamp(Math.round((drag.oy + dy) * 1000) / 1000, -0.42, 0.42),
    }));
  };

  const onPointerUp = event => {
    if (dragRef.current?.id === event.pointerId) dragRef.current = null;
  };

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await reprocessPhoto(imagePath, adjust);
      onApplied(updated);
      message('Product photo updated cleanly.');
      onClose();
    } catch (error) {
      message(error.message || 'Could not adjust image.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const previewSrc = adjust.mode === 'auto' && adjust.rotate === 0 ? imagePath : originalUrl;
  const previewStyle = adjust.mode === 'manual'
    ? {
        transform: `translate(${adjust.offsetX * 100}%, ${adjust.offsetY * 100}%) rotate(${adjust.rotate}deg) scale(${adjust.zoom})`,
      }
    : adjust.rotate
      ? { transform: `rotate(${adjust.rotate}deg)` }
      : undefined;

  return (
    <Dialog title="Adjust product photo" wide onClose={onClose}>
      <div className="grid gap-4">
        {quality?.warnings?.length > 0 && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200" role="status">
            {quality.warnings[0]}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem] md:items-start">
          <div className="grid gap-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Product card preview ({adjust.mode === 'auto' ? 'Auto Fit' : adjust.mode === 'original' ? 'Original framing' : `Manual ${Math.round(adjust.zoom * 100)}%`})</span>
              <span>Drag image to reposition</span>
            </div>
            <div
              className="relative mx-auto aspect-square w-full max-w-[260px] touch-none select-none overflow-hidden rounded-2xl border border-line bg-white p-3 shadow-xs cursor-grab active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <img
                src={previewSrc}
                alt="Product card framing preview"
                draggable={false}
                className="size-full object-contain transition-transform duration-150"
                style={previewStyle}
              />
              <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-bold text-surface">20% OFF</span>
              <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">• In stock</span>
            </div>
          </div>

          <div className="grid gap-2 rounded-xl border border-line bg-soft p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink"><SlidersHorizontal size={14}/>Fit controls</p>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" className={adjust.mode === 'auto' && !adjust.rotate ? 'primary min-h-9 text-xs' : 'secondary min-h-9 text-xs'} onClick={() => setAdjust(DEFAULT_ADJUST)}>
                <Sparkles size={14}/>Auto Fit
              </button>
              <button type="button" className={adjust.mode === 'original' ? 'primary min-h-9 text-xs' : 'secondary min-h-9 text-xs'} onClick={() => setAdjust(current => ({ ...DEFAULT_ADJUST, mode: 'original', rotate: current.rotate }))}>
                <Maximize2 size={14}/>Restore Original
              </button>
              <button type="button" className="secondary min-h-9 text-xs" onClick={() => stepZoom(0.15)}><ZoomIn size={14}/>Zoom In</button>
              <button type="button" className="secondary min-h-9 text-xs" onClick={() => stepZoom(-0.15)}><ZoomOut size={14}/>Zoom Out</button>
              <button type="button" className="secondary min-h-9 text-xs" onClick={() => rotateBy(-90)}><RotateCcw size={14}/>Rotate Left</button>
              <button type="button" className="secondary min-h-9 text-xs" onClick={() => rotateBy(90)}><RotateCw size={14}/>Rotate Right</button>
            </div>
            <div className="grid gap-1 pt-1">
              <span className="text-[11px] font-medium text-muted">Reposition</span>
              <div className="grid grid-cols-3 justify-items-center gap-1">
                <span />
                <button type="button" className="secondary size-8 p-0" aria-label="Move up" onClick={() => nudge(0, -0.05)}><ArrowUp size={14}/></button>
                <span />
                <button type="button" className="secondary size-8 p-0" aria-label="Move left" onClick={() => nudge(-0.05, 0)}><ArrowLeft size={14}/></button>
                <button type="button" className="secondary size-8 p-0 text-[10px]" aria-label="Reset position" onClick={() => setAdjust(DEFAULT_ADJUST)}>Reset</button>
                <button type="button" className="secondary size-8 p-0" aria-label="Move right" onClick={() => nudge(0.05, 0)}><ArrowRight size={14}/></button>
                <span />
                <button type="button" className="secondary size-8 p-0" aria-label="Move down" onClick={() => nudge(0, 0.05)}><ArrowDown size={14}/></button>
                <span />
              </div>
            </div>
          </div>
        </div>

        <div className="dialog-actions">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="primary" disabled={busy} onClick={apply}><Check size={16}/>{busy ? 'Applying…' : 'Save fit'}</button>
        </div>
      </div>
    </Dialog>
  );
}
