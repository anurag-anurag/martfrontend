import { useEffect,useRef,useState } from 'react';
import { Camera, ImageUp, VideoOff } from 'lucide-react';
import { message } from '../../store/kiosk.js';

const normalize=value=>/^[A-Z0-9]{8,32}$/i.test(value?.trim() || '')?value.trim().toUpperCase():null;
function drawFrame(canvas,source,width,height,decode) {
  const scale=Math.min(1,960/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(source,0,0,canvas.width,canvas.height);
  return decode(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)?.data;
}
export function QrReader({onCode}) {
  const video=useRef(null),camera=useRef(null),decodeRef=useRef(null),canvas=useRef(null),mounted=useRef(true),frame=useRef(null);
  const [status,setStatus]=useState('idle');
  const [hint,setHint]=useState('');
  const [devices,setDevices]=useState([]),[chosen,setChosen]=useState('');
  const [readBusy,setReadBusy]=useState(false);
  const usable=window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  const stop=()=>{
    if(frame.current){clearTimeout(frame.current);frame.current=null;}
    camera.current?.getTracks().forEach(track=>track.stop());camera.current=null;
    if(video.current)video.current.srcObject=null;
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stop();};},[]);
  const getDecoder=async()=>{
    decodeRef.current ||= (await import('jsqr')).default;
    canvas.current ||= document.createElement('canvas');
    return decodeRef.current;
  };
  const start=async (device=chosen)=>{
    if(!usable)return;
    stop();setHint('');setStatus('opening');
    try {
      const decode=await getDecoder();
      if(!mounted.current)return;
      const stream=await navigator.mediaDevices.getUserMedia({video:{...(device?{deviceId:{exact:device}}:{facingMode:{ideal:'environment'}}),width:{ideal:1280}},audio:false});
      if(!mounted.current){stream.getTracks().forEach(track=>track.stop());return;}
      camera.current=stream;
      video.current.srcObject=stream;
      await video.current.play();
      setStatus('active');
      navigator.mediaDevices.enumerateDevices?.().then(rows=>{if(mounted.current)setDevices(rows.filter(row=>row.kind==='videoinput'));}).catch(()=>{});
      setChosen(stream.getVideoTracks()[0]?.getSettings().deviceId||device);
      const read=()=>{
        if(!camera.current || !video.current)return;
        const source=video.current;
        const value=source.readyState>=2&&source.videoWidth?drawFrame(canvas.current,source,source.videoWidth,source.videoHeight,decode):null;
        const code=normalize(value);
        if(value&&!code)setHint('This QR does not contain a SmartMart shopping reference.');
        if(code){stop();setStatus('idle');onCode(code);return;}
        frame.current=setTimeout(read,180);
      };
      read();
    } catch(error){
      stop();
      if(mounted.current){setStatus('idle');setHint(error.name==='NotAllowedError'?'Camera permission was denied. Use an image, USB scanner, or enter the reference.':'Camera unavailable. Use an image or enter the reference.');}
    }
  };
  const upload=async file=>{
    if(!file)return;
    if(file.size>8*1024*1024){message('Choose a QR image under 8 MB.','error');return;}
    setReadBusy(true);setHint('');
    let bitmap;
    try {
      const decode=await getDecoder();
      bitmap=await createImageBitmap(file);
      const code=normalize(drawFrame(canvas.current,bitmap,bitmap.width,bitmap.height,decode));
      if(!code)throw new Error('No SmartMart reference was found in this QR image.');
      if(mounted.current){stop();setStatus('idle');onCode(code);}
    }catch(error){if(mounted.current)setHint(error.message);}
    finally{bitmap?.close();if(mounted.current)setReadBusy(false);}
  };
  return <section className="grid gap-3 rounded-2xl border border-line bg-soft p-3" aria-label="QR scanner">
    <div className="flex flex-wrap items-center gap-2">
      {status==='active'?<button type="button" className="secondary" onClick={()=>{stop();setStatus('idle');}}><VideoOff size={16}/> Stop camera</button>:
        <button type="button" className="secondary" disabled={!usable||status==='opening'} onClick={()=>void start()}><Camera size={16}/>{status==='opening'?'Opening camera…':'Enable camera'}</button>}
      <label className="secondary cursor-pointer focus-within:ring-2 focus-within:ring-accent"><ImageUp size={16}/>{readBusy?'Reading image…':'Scan from image'}
        <input aria-label="Scan from image" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={readBusy} onChange={event=>{void upload(event.target.files[0]);event.target.value='';}}/>
      </label>
    </div>
    {devices.length>1&&<label className="grid gap-1 text-sm">Camera<select value={chosen} onChange={e=>{setChosen(e.target.value);if(status==='active')void start(e.target.value);}} disabled={status==='opening'}>{devices.map((device,i)=><option key={device.deviceId} value={device.deviceId}>{device.label||'Camera '+(i+1)}</option>)}</select></label>}
    {!usable&&<p className="text-sm text-muted">Camera scanning requires HTTPS or localhost and a supported browser.</p>}
    {hint&&<p className="text-sm text-muted" role="status">{hint}</p>}
    <div className={status==='active'?'relative overflow-hidden rounded-xl bg-slate-900':'hidden'}><video ref={video} muted playsInline className="mx-auto max-h-72 w-full object-contain"/><div aria-hidden="true" className="scanner-frame pointer-events-none absolute inset-[20%] rounded-2xl border-2 border-white/80"/></div>
  </section>;
}
