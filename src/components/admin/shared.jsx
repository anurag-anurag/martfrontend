import { useRef,useState } from 'react';
import { Camera,ChevronRight,ImagePlus } from 'lucide-react';
import { Dialog,Empty,Failure,Skeleton,upload } from "../ui/index.jsx";
import { message } from "../../store/kiosk.js";

export function Page({ title,description,actions,children }) {
  return <div className="mx-auto grid max-w-[1600px] gap-4 p-3 sm:gap-5 sm:p-6 lg:p-7"><div className="admin-page-head"><div><p className="admin-crumb">Workspace <ChevronRight size={12}/> {title}</p><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}</div>{children}</div>;
}
export function Panel({ title,aside,children,className = '' }) {
  return <section className={'admin-panel ' + className}>{(title || aside) && <div className="panel-heading">{title && <h2>{title}</h2>}{aside}</div>}{children}</section>;
}
export function Data({ query,children }) {
  return query.isPending ? <Skeleton count={3}/> : query.isError ? <Failure query={query}/> : children(query.data);
}
export function Table({ columns,rows,empty = 'Nothing to show yet' }) {
  return rows.length ? <div className="table-scroll"><table className="data-table"><thead><tr>{columns.map(([label],i) => <th key={i} scope="col">{label}</th>)}</tr></thead><tbody>{rows.map((row,i) => <tr key={row._id || row.sku || row.key || i}>{columns.map(([,render],index) => <td key={index}>{typeof render === 'function' ? render(row) : row[render] ?? '—'}</td>)}</tr>)}</tbody></table></div>
    : <Empty title={empty}/>;
}
export function ModalForm({ title,onClose,onSubmit,children,button = 'Save',wide = false }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  return <Dialog {...{ title,onClose,wide }}><form className="grid gap-4" onSubmit={async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);setError('');
    try { await onSubmit(Object.fromEntries(form)); onClose(); }
    catch (error) {setError(error.message);}
    finally {setBusy(false);}
  }}>{children}{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button className="secondary" type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : button}</button></div></form></Dialog>;
}
export function PhotoInput({ images,onChange,multiple=false,limit=multiple?10:1 }) {
  const picker=useRef(null), camera=useRef(null), replace=useRef(null);
  const [busy,setBusy]=useState(false);
  const choose=(index,input=picker)=>{replace.current=index;input.current.click();};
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
      for(const file of files)uploaded.push(await upload(file));
      onChange(index===null?[...images,...uploaded]:images.map((value,i)=>i===index?uploaded[0]:value));
    } catch(error){message(error.message,'error');}
    finally{setBusy(false);}
  };
  const change=event=>{
    void load(event.target.files,replace.current);
    event.target.value='';
  };
  return <div className="grid gap-3">
    {images.length>0 && <ol className="grid grid-cols-2 gap-2 md:grid-cols-3">{images.map((image,index)=><li key={image+index} className="grid gap-1 rounded-xl border border-line bg-soft p-2"><img className="mx-auto aspect-square w-full max-w-40 rounded-lg object-contain" src={image} alt={'Image '+(index+1)}/>
      <div className="flex flex-wrap justify-center gap-1">{multiple&&<><button className="text-button min-h-8 text-xs" type="button" disabled={busy||!index} onClick={()=>onChange([image,...images.filter((_,i)=>i!==index)])}>{index===0?'Main photo':'Set as main'}</button><button type="button" aria-label={'Move image '+(index+1)+' earlier'} disabled={busy||!index} className="secondary min-h-7 px-1.5" onClick={()=>shift(index,-1)}>←</button><button type="button" aria-label={'Move image '+(index+1)+' later'} disabled={busy||index===images.length-1} className="secondary min-h-7 px-1.5" onClick={()=>shift(index,1)}>→</button></>}
      <button type="button" className="text-button min-h-8 text-xs" disabled={busy} onClick={()=>choose(index)}>Replace</button><button type="button" className="text-button danger min-h-8 text-xs" disabled={busy} onClick={()=>onChange(images.filter((_,i)=>i!==index))}>Remove</button></div>
      {(image.startsWith('/uploads/')&&image.endsWith('-display.webp'))&&<a className="text-button min-h-8 text-xs" href={'/api/v1/admin/uploads/original?path='+encodeURIComponent(image)} target="_blank" rel="noreferrer">View original</a>}
    </li>)}</ol>}
    <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp" multiple={multiple} onChange={change}/>
    <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={change}/>
    <div className="grid gap-2 rounded-xl border border-dashed border-line bg-soft p-3"
      onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();void load(event.dataTransfer.files,null);}}>
      <p className="text-xs text-muted">Drop JPEG, PNG or WebP photos here, up to 12 MB each.</p>
      <div className="flex flex-wrap gap-2">
        <button className="secondary" type="button" disabled={busy||images.length>=limit} onClick={()=>choose(null)}><ImagePlus size={17}/>{busy?'Uploading…':'Upload image'}</button>
        <button className="secondary" type="button" disabled={busy||images.length>=limit} onClick={()=>choose(null,camera)}><Camera size={17}/>Take photo</button>
      </div>
    </div>
  </div>;
}
export const day = value => value ? new Date(value).toLocaleDateString('en-IN',{ timeZone:'Asia/Kolkata' }) : '—';
export const timestamp = value => value ? new Date(value).toLocaleString('en-IN',{ timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short' }) : '—';
export const today = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date());
export const status = value => <span className={'status ' + value}>{value}</span>;
export const selectName = row => row?.name || '—';
