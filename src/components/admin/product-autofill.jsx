import { useEffect,useRef,useState } from 'react';
import { Check,RefreshCw,Sparkles,X } from 'lucide-react';
import { PhotoInput } from './shared.jsx';

export function ProductAutoFill({images,onImages,categories,values,apply,captureBarcode,onOpenExisting}) {
  const [enabled,setEnabled]=useState(true);
  const [revision,retry]=useState(0);
  const [result,setResult]=useState(null);
  const uploaded=useRef(null);
  const active=useRef(null);
  const photo=images[0];
  const categoriesRef=useRef(categories);
  categoriesRef.current=categories;

  useEffect(()=>{
    if(!enabled||!photo)return;
    const controller=new AbortController();
    active.current=controller;
    setResult({photo,busy:true});
    void (async ()=>{
      try{
        const engine=await import('../../services/packaging-recognition.js');
        const source=uploaded.current?.path===photo?uploaded.current.file:photo;
        const recognized=await engine.readPackaging(source,controller.signal);
        const details=await engine.packagingSuggestions(recognized,categoriesRef.current,controller.signal);
        if(!controller.signal.aborted){
          if(recognized.barcode&&!details.match)captureBarcode(recognized.barcode);
          setResult({photo,...details});
        }
      }catch{
        if(!controller.signal.aborted)setResult({photo,error:true});
      }
    })();
    return ()=>controller.abort();
  },[photo,enabled,revision,captureBarcode]);

  const analysis=enabled&&result?.photo===photo?result:null;
  return <div className="grid gap-3">
    <PhotoInput images={images} multiple onChange={onImages} onUploaded={(file,path)=>{uploaded.current={file,path};}}/>
    <section className="admin-autofill" aria-label="Smart AutoFill">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2"><Sparkles size={18}/>Smart AutoFill</h3>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={event=>setEnabled(event.target.checked)}/>Analyze automatically</label>
      </div>
      {!photo&&<p className="muted">Add a clear photo of the packaging or barcode.</p>}
      {analysis?.busy&&<p role="status" className="flex items-center gap-2 text-sm"><RefreshCw size={16} className="motion-safe:animate-spin"/>Analyzing image…</p>}
      {analysis&&!analysis.busy&&<div aria-live="polite">
        {analysis.match&&<div className="admin-autofill-row mb-2"><p>This barcode belongs to <strong>{analysis.match.name}</strong>.</p>
          <button type="button" className="secondary" onClick={()=>onOpenExisting(analysis.match)}>Edit existing product</button></div>}
        {analysis.suggestions?.length?<><h4 className="mb-2 text-sm font-semibold">Review suggestions</h4>
          <ul className="grid gap-2">{analysis.suggestions.map(({field,label,value,display,source})=>{
            const present=String(values[field]??'').trim()!=='';
            const applied=present&&String(values[field])===String(value);
            const unavailable=field==='subcategory'&&!values.category;
            return <li className="admin-autofill-row" key={field}><div><small className="text-muted">{label} · {source}</small><p>{display}</p></div>
              <button type="button" className="secondary" disabled={present||unavailable} aria-label={'Use '+label} onClick={()=>apply(field,value)}>
                {applied?<><Check size={15}/>In form</>:present?'Field filled':unavailable?'Choose category':'Use'}
              </button>
            </li>;
          })}</ul></>:<p className="muted">{analysis.error?'This image could not be analyzed. Manual entry is available.':'No reliable text or barcode detected. Try a closer, well-lit photo.'}</p>}
      </div>}
      {photo&&<div className="flex flex-wrap gap-2">
        {enabled&&<button type="button" className="text-button" onClick={()=>retry(value=>value+1)} disabled={analysis?.busy}><RefreshCw size={16}/>Retry analysis</button>}
        <button type="button" className="text-button" onClick={()=>{active.current?.abort();onImages(images.slice(1));}}><X size={16}/>Clear image</button>
      </div>}
    </section>
  </div>;
}
