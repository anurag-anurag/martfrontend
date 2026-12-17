import { useEffect, useRef, useState } from 'react';
import { Camera, ImageUp, LoaderCircle, VideoOff } from 'lucide-react';
import { message } from '../../store/kiosk.js';
import { Select } from '../ui/index.jsx';

const defaultCamera = '';
const scanInterval = 60;

async function openCamera(deviceId) {
  const source = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } };
  const video = { ...source, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video });
  } catch (error) {
    if (!deviceId || !['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error;
    return openCamera(defaultCamera);
  }
}

async function focusContinuously(track) {
  try {
    if (!track.getCapabilities?.()?.focusMode?.includes('continuous')) return;
    const settings = track.getConstraints?.() || {};
    await track.applyConstraints?.({
      ...settings,
      advanced: [...(settings.advanced || []), { focusMode: 'continuous' }],
    });
  } catch { /* Let the camera use its default focus. */ }
}

export function RequestCodeReader({ onCode }) {
  const video = useRef(null);
  const mounted = useRef(true);
  const onCodeRef = useRef(onCode);
  const [camera, setCamera] = useState({ device: defaultCamera });
  const [status, setStatus] = useState('opening');
  const [hint, setHint] = useState('');
  const [devices, setDevices] = useState([]);
  const [chosen, setChosen] = useState(defaultCamera);
  const [readBusy, setReadBusy] = useState(false);
  const usable = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => { onCodeRef.current = onCode; }, [onCode]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!usable || !camera) return;
    const preview = video.current;
    let disposed = false;
    let stream, track, timer, videoFrame;

    const stop = () => {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      if (videoFrame !== undefined) preview.cancelVideoFrameCallback?.(videoFrame);
      track?.removeEventListener('ended', ended);
      stream?.getTracks().forEach(media => media.stop());
      if (preview.srcObject === stream) preview.srcObject = null;
    };
    function fail(text) {
      if (disposed) return;
      stop();
      setCamera(null);
      setStatus('idle');
      setHint(text);
    }
    function ended() {
      fail('Camera disconnected. Retry or scan an image.');
    }

    function found(code) {
      if (!code || disposed) return;
      stop();
      setCamera(null);
      setStatus('idle');
      onCodeRef.current(code);
    }

    async function startPreview() {
      stream = await openCamera(camera.device);
      if (disposed) {
        stream.getTracks().forEach(media => media.stop());
        return;
      }
      track = stream.getVideoTracks()[0];
      if (!track) throw new Error('No video track available.');
      track.addEventListener('ended', ended);
      preview.srcObject = stream;
      setChosen(track.getSettings?.().deviceId || camera.device);
      void navigator.mediaDevices.enumerateDevices?.().then(list => {
        if (!disposed) setDevices(list.filter(item => item.kind === 'videoinput' && item.deviceId));
      }).catch(() => {});
      await preview.play();
      if (!disposed) void focusContinuously(track);
    }

    async function start() {
      try {
        const [{ createPassDecoder }] = await Promise.all([import('./request-code-decode.js'), startPreview()]);
        if (disposed) return;
        const reader = createPassDecoder();
        setStatus('active');
        let attempt = 0;
        let previousTime = -1;
        let previousScan = -Infinity;
        let frameErrors = 0;
        function schedule() {
          if (disposed) return;
          if (typeof preview.requestVideoFrameCallback === 'function') videoFrame = preview.requestVideoFrameCallback(scan);
          else timer = setTimeout(() => scan(performance.now()), scanInterval);
        }
        function scan(now) {
          if (disposed) return;
          if (!document.hidden && preview.readyState >= 2 && preview.currentTime !== previousTime && now - previousScan >= scanInterval) {
            previousTime = preview.currentTime;
            previousScan = now;
            const index = attempt++;
            if (index % 2 === 0) void reader.nativeFrame(preview).then(found);
            try {
              const code = reader.frame(preview, index);
              frameErrors = 0;
              if (code) return found(code);
            } catch {
              if (++frameErrors >= 4) return fail('Camera frames could not be read. Retry or scan an image.');
            }
            if (attempt === 35) setHint('Fit the whole barcode between the corners. If it looks blurry, move slightly farther away.');
          }
          schedule();
        }
        scan(performance.now());
      } catch (error) {
        fail(error.name === 'NotAllowedError'
          ? 'Allow camera access in your browser, then retry or scan an image.'
          : 'Camera unavailable. Try another camera, scan an image or enter the reference.');
      }
    }

    void start();
    return stop;
  }, [camera, usable]);

  function start(device) {
    setHint('');
    setStatus('opening');
    setCamera({ device });
  }

  function stop() {
    setCamera(null);
    setStatus('idle');
    setHint('');
  }

  async function upload(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      message('Choose a barcode or QR image under 8 MB.', 'error');
      return;
    }
    stop();
    setReadBusy(true);
    try {
      const { createPassDecoder } = await import('./request-code-decode.js');
      const code = await createPassDecoder().image(file);
      if (!mounted.current) return;
      if (code) onCodeRef.current(code);
      else setHint('Could not read the barcode. Try a clearer image or enter the reference.');
    } catch {
      if (mounted.current) setHint('Could not open this image. Try another image or enter the reference.');
    } finally {
      if (mounted.current) setReadBusy(false);
    }
  }

  const cameraOpen = usable && !!camera;
  const cameraLabel = cameraOpen ? 'Stop camera' : hint ? 'Retry camera' : 'Start camera';
  const CameraIcon = cameraOpen ? status === 'opening' ? LoaderCircle : VideoOff : Camera;
  return <section className="pos-scanner" aria-label="Billing pass barcode scanner">
    <div className="pos-scanner-controls">
      <div className="pos-request-actions">
        <button type="button" className={cameraOpen ? 'icon-button pos-icon' : 'secondary'} aria-label={cameraLabel} title={cameraLabel}
          disabled={!usable || readBusy} onClick={() => cameraOpen ? stop() : start(chosen)}>
          <CameraIcon size={18} aria-hidden="true" className={cameraOpen && status === 'opening' ? 'animate-spin' : undefined}/>
          {!cameraOpen && cameraLabel}
        </button>
        <label className="icon-button pos-icon cursor-pointer focus-within:ring-2 focus-within:ring-accent" title="Scan barcode image">
          {readBusy ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin"/> : <ImageUp size={18} aria-hidden="true"/>}
          <input aria-label="Scan from image" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp"
            disabled={readBusy} onChange={event => { void upload(event.target.files[0]); event.target.value = ''; }}/>
        </label>
      </div>
      {devices.length > 1 && <Select aria-label="Camera" value={chosen} disabled={status === 'opening' || readBusy}
        onChange={event => { setChosen(event.target.value); start(event.target.value); }}>
        <option value={defaultCamera}>Default camera</option>
        {devices.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || 'Camera ' + (index + 1)}</option>)}
      </Select>}
    </div>
    <div className="pos-scanner-preview" hidden={!cameraOpen}>
      <video ref={video} muted playsInline autoPlay/>
      {status === 'active' && <div aria-hidden="true" className="scanner-frame"/>}
    </div>
    <p className="text-sm text-muted" role="status">
      {readBusy ? 'Reading image…' : hint || (!usable ? 'Camera needs HTTPS and a supported browser. Scan an image or enter the reference.'
        : status === 'opening' ? 'Opening camera…' : status === 'active' ? 'Fit the whole barcode between the corners.' : 'Scan an image or start the camera.')}
    </p>
  </section>;
}
