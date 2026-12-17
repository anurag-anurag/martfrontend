import { useRef,useState } from 'react';
import { Box,Trash2,Upload } from 'lucide-react';
import { send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';

export function ModelInput({ path,onChange }) {
  const chooser=useRef(null);
  const [busy,setBusy]=useState(false);
  return <div className="grid gap-3 rounded-2xl border border-line bg-soft p-4">
    <h3 className="inline-flex items-center gap-2"><Box size={19}/> Product model</h3>
    <p className="text-sm text-muted">Use GLB or self-contained GLTF 2.0 up to 12 MB. External assets are rejected.</p>
    {path && <p className="truncate text-xs text-muted">{path.split('/').at(-1)}</p>}
    <input ref={chooser} hidden type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" onChange={async event=>{
      const file=event.target.files?.[0];event.target.value='';
      if(!file)return;
      if(file.size>12*1024*1024){message('The model exceeds 12 MB.','error');return;}
      setBusy(true);
      const body=new FormData();body.set('model',file);
      try {const result=await send('/admin/uploads/model',body);onChange(result.path);}
      catch (error) {message(error.message,'error');}
      finally {setBusy(false);}
    }}/>
    <div className="flex flex-wrap gap-2"><button type="button" className="secondary" disabled={busy} onClick={()=>chooser.current.click()}><Upload size={16}/>{busy?'Uploading…':path?'Replace model':'Upload model'}</button>
    {path && <button type="button" className="text-button danger" aria-label="Remove model" title="Remove model" disabled={busy} onClick={()=>onChange('')}><Trash2 size={16}/></button>}</div>
  </div>;
}
