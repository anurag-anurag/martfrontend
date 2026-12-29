import { useId,useRef,useState,useSyncExternalStore } from 'react';
import { AlertTriangle, Camera,ChevronDown,Check,ImagePlus,SlidersHorizontal,Trash2 } from 'lucide-react';
import { Dialog,Empty,Failure,upload } from "../ui/index.jsx";
import { message } from "../../store/kiosk.js";
import { preparePhotoUpload } from "../../services/photo-prepare.js";
import { CameraCaptureDialog, PhotoAdjustDialog } from "./photo-adjuster.jsx";

import { AdminModuleTile } from './admin-icons.jsx';
import { isNativeAdmin } from '../../services/admin-native.js';
import { AdminLoading } from './loading.jsx';

const compactWidth='(max-width: 1024px), (max-width: 1180px) and (pointer: coarse)';
const isCompactAdmin=()=>isNativeAdmin()||window.matchMedia(compactWidth).matches;
function subscribeToAdminWidth(callback) {
  const media=window.matchMedia(compactWidth);
  media.addEventListener('change',callback);
  return ()=>media.removeEventListener('change',callback);
}
export function useCompactAdmin() {
  return useSyncExternalStore(subscribeToAdminWidth,isCompactAdmin,()=>false);
}

export function Page({ title,description,actions,children,className='' }) {
  return <div className={'mx-auto grid max-w-[1600px] gap-4 p-3 sm:gap-5 sm:p-6 lg:p-7 '+className}><div className="admin-page-head"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}</div>{children}</div>;
}
export function Panel({ title,aside,children,className = '' }) {
  return <section className={'admin-panel ' + className}>{(title || aside) && <div className="panel-heading">{title && <h2>{title}</h2>}{aside}</div>}{children}</section>;
}
export function Data({ query,children,loading='records',loadingCount }) {
  return query.isPending ? <AdminLoading variant={loading} count={loadingCount}/> : query.isError ? <Failure query={query}/> : children(query.data);
}
export function Table({ columns,rows,empty = 'Nothing to show yet',stackOnPhone=true,className='' }) {
  if (!rows.length) return <Empty title={empty}/>;
  return <div className="table-scroll"><table className={['data-table',stackOnPhone?'phone-data-cards':'',className].filter(Boolean).join(' ')} role="table">
    <thead role="rowgroup"><tr role="row">{columns.map(([label],i) => <th key={i} role="columnheader" scope="col">{label}</th>)}</tr></thead>
    <tbody role="rowgroup">{rows.map((row,i) => <tr key={row._id || row.sku || row.key || i} role="row">
      {columns.map(([label,render],index) => {
        const content=typeof render === 'function' ? render(row) : row[render] ?? '—';
        return <td key={index} role="cell">{stackOnPhone ? <>
          {label&&<span aria-hidden="true" className="phone-cell-label">{label}</span>}
          <div className="phone-cell-value">{content}</div>
        </> : content}</td>;
      })}
    </tr>)}</tbody>
  </table></div>;
}
export function FormSection({id,title,icon:Icon,module='products',children,expanded=false}) {
  return <details id={id} className="admin-form-section" open={expanded||undefined}>
    <summary><span className="flex items-center gap-2.5">{Icon && <AdminModuleTile module={module} icon={Icon} size={15} className="size-7 rounded-lg"/>}<span>{title}</span></span><ChevronDown size={17}/></summary>
    <div className="admin-form-section-body">{children}</div>
  </details>;
}
export function ModalForm({ title,subtitle='',onClose,onSubmit,children,button = 'Save',wide = false,compact = false,fullscreenMobile = false,protectDraft = false }) {
  const [busy,setBusy] = useState(false);
  const dirty=useRef(false);
  const protect=protectDraft&&isNativeAdmin();
  const canDismiss=()=>!protect||!busy&&(!dirty.current||window.confirm('Discard unsaved product changes?'));
  const invalidToastRef = useRef(0);
  const formId = useId();
  const isCompactAdmin = useCompactAdmin();
  const compactMobile = Boolean(compact && isCompactAdmin);
  const useFull = Boolean((fullscreenMobile || compact) && isCompactAdmin);
  const actions = (
    <div className={'dialog-actions ' + (compactMobile || useFull ? 'admin-form-actions' : '')}>
      <button className="secondary" type="button" onClick={()=>{if(canDismiss())onClose();}}>Cancel</button>
      <button className="primary" type="submit" form={useFull ? formId : undefined} disabled={busy}><Check size={16}/>{busy ? 'Saving…' : button}</button>
    </div>
  );
  return <Dialog {...{ title,subtitle,onClose,wide }} beforeDismiss={canDismiss} fixedHeader={compact||useFull} fullscreenMobile={useFull} footer={useFull ? actions : null} className={compactMobile?'admin-sheet':''}><form id={formId} className="grid gap-3" onChange={()=>{dirty.current=true;}} onInvalid={event=>{
    for(let parent=event.target.parentElement;parent&&parent!==event.currentTarget;parent=parent.parentElement) {
      if(parent.tagName==='DETAILS')parent.open=true;
    }
    const now = Date.now();
    if (now - invalidToastRef.current > 250) {
      invalidToastRef.current = now;
      const fieldLabel = event.target.closest('label')?.querySelector('span')?.textContent?.trim()
        || event.target.getAttribute('aria-label')
        || event.target.name
        || 'Field';
      const detail = event.target.validationMessage || 'Please fill in this required field.';
      message(`${fieldLabel}: ${detail}`, 'error');
      const targetEl = event.target;
      requestAnimationFrame(() => targetEl?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }));
    }
  }} onSubmit={async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try { await onSubmit(Object.fromEntries(form)); onClose(); }
    catch (error) {
      if (!error?._toasted) message(error?.message || 'Could not save.', 'error');
    }
    finally {setBusy(false);}
  }}>{children}{!useFull && actions}</form></Dialog>;
}
export function PhotoInput({ images,onChange,onUploaded,multiple=false,limit=multiple?10:1 }) {
  const picker=useRef(null), camera=useRef(null), replace=useRef(null);
  const [busy,setBusy]=useState(false);
  const [metaByPath,setMetaByPath]=useState({});
  const [adjusting,setAdjusting]=useState(null);
  const [cameraOpen,setCameraOpen]=useState(false);
  const choose=(index,input=picker)=>{replace.current=index;input.current.click();};
  const triggerCamera=()=>{
    const hasCoarse=typeof window!=='undefined'&&window.matchMedia?.('(pointer: coarse)').matches;
    if(hasCoarse||!navigator.mediaDevices?.getUserMedia)choose(null,camera);
    else setCameraOpen(true);
  };
  const shift=(index,offset)=>{
    const result=[...images];
    [result[index],result[index+offset]]=[result[index+offset],result[index]];
    onChange(result);
  };
  const load=async (selection,index)=> {
    if(busy)return;
    const files=Array.from(selection).slice(0,index!==null?1:limit-images.length);
    if(!files.length)return;
    setBusy(true);
    try {
      const uploaded=[];
      for(const raw of files){
        const file=await preparePhotoUpload(raw);
        const result=await upload(file,null,{detailed:true});
        uploaded.push({file,result});
        setMetaByPath(current=>({...current,[result.path]:result}));
        if(result.quality?.warnings?.length){
          message(result.quality.warnings[0],'warning');
        }
      }
      const paths=uploaded.map(entry=>entry.result.path);
      onChange(index===null?[...images,...paths]:images.map((value,i)=>i===index?paths[0]:value));
      if(index===0||!images.length)onUploaded?.(uploaded[0].file,paths[0]);
    } catch(error){message(error.message,'error');}
    finally{setBusy(false);}
  };
  const change=event=>{
    void load(event.target.files,replace.current);
    event.target.value='';
  };
  return <div className="grid gap-3">
    {images.length>0 && <ol className="grid grid-cols-2 gap-2 md:grid-cols-3">{images.map((image,index)=>{
      const info=metaByPath[image];
      const editable=image.startsWith('/uploads/')&&(image.endsWith('-display.webp')||/\.(?:jpg|png|webp)$/i.test(image));
      return <li key={image+index} className="grid gap-1.5 rounded-xl border border-line bg-soft p-2">
        <div className="relative mx-auto aspect-square w-full max-w-40 overflow-hidden rounded-lg border border-line bg-white p-2">
          <img className="size-full object-contain" src={image} alt={'Image '+(index+1)}/>
          {info?.occupancy && <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">{info.occupancy}% fit</span>}
        </div>
        {info?.quality?.warnings?.length > 0 && (
          <p className="flex items-start gap-1 rounded-md bg-amber-500/12 px-1.5 py-1 text-[11px] leading-tight text-amber-800 dark:text-amber-200">
            <AlertTriangle size={12} className="mt-0.5 shrink-0"/><span>{info.quality.warnings[0]}</span>
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-1">{multiple&&<><button className="text-button min-h-8 text-xs" type="button" disabled={busy||!index} onClick={()=>onChange([image,...images.filter((_,i)=>i!==index)])}>{index===0?'Main photo':'Set as main'}</button><button type="button" aria-label={'Move image '+(index+1)+' earlier'} disabled={busy||!index} className="secondary min-h-7 px-1.5" onClick={()=>shift(index,-1)}>←</button><button type="button" aria-label={'Move image '+(index+1)+' later'} disabled={busy||index===images.length-1} className="secondary min-h-7 px-1.5" onClick={()=>shift(index,1)}>→</button></>}
        {editable && <button type="button" className="text-button min-h-8 text-xs" disabled={busy} onClick={()=>setAdjusting({index,image,quality:info?.quality})}><SlidersHorizontal size={13}/>Adjust</button>}
        <button type="button" className="text-button min-h-8 text-xs" disabled={busy} onClick={()=>choose(index)}>Replace</button><button type="button" className="text-button danger min-h-8 text-xs" aria-label={'Remove image '+(index+1)} title="Remove" disabled={busy} onClick={()=>onChange(images.filter((_,i)=>i!==index))}><Trash2 size={15}/></button></div>
        {(image.startsWith('/uploads/')&&image.endsWith('-display.webp'))&&<a className="text-button min-h-8 text-xs" href={'/api/v1/admin/uploads/original?path='+encodeURIComponent(image)} target="_blank" rel="noreferrer">View original</a>}
      </li>;
    })}</ol>}
    <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" multiple={multiple} onChange={change}/>
    <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={change}/>
    <div className="grid gap-2 rounded-xl border border-dashed border-line bg-soft p-3"
      onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();void load(event.dataTransfer.files,null);}}>
      <p className="text-xs text-muted">Auto-fits JPEG, PNG, WebP or mobile camera photos cleanly to product cards (up to 12 MB each).</p>
      <div className="flex flex-wrap gap-2">
        <button className="secondary" type="button" disabled={busy||images.length>=limit} onClick={()=>choose(null)}><ImagePlus size={17}/>{busy?'Optimizing…':'Upload image'}</button>
        <button className="secondary" type="button" disabled={busy||images.length>=limit} onClick={triggerCamera}><Camera size={17}/>Take photo</button>
      </div>
    </div>
    {cameraOpen && (
      <CameraCaptureDialog
        onClose={()=>setCameraOpen(false)}
        onFallbackFile={()=>choose(null,camera)}
        onCapture={file=>void load([file],null)}
      />
    )}
    {adjusting && (
      <PhotoAdjustDialog
        imagePath={adjusting.image}
        quality={adjusting.quality}
        onClose={()=>setAdjusting(null)}
        onApplied={updated=>{
          setMetaByPath(current=>({...current,[updated.path]:updated}));
          onChange(images.map((value,i)=>i===adjusting.index?updated.path:value));
        }}
      />
    )}
  </div>;
}
export const day = value => value ? new Date(value).toLocaleDateString('en-IN',{ timeZone:'Asia/Kolkata' }) : '—';
export const timestamp = value => value ? new Date(value).toLocaleString('en-IN',{ timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short' }) : '—';
export const today = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date());
export const status = value => <span className={'status ' + value}>{value}</span>;
export const selectName = row => row?.name || '—';
