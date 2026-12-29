import { lazy,Suspense,useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box,RefreshCw,Search,Sparkles } from 'lucide-react';
import { api,parameters,send } from '../../services/api.js';
import { Field,useAction,useAdmin,Select } from '../../components/ui/index.jsx';
import { Data,Page,Panel,status,timestamp } from '../../components/admin/shared.jsx';

const ProductViewer=lazy(()=>import('../../features/product-viewer.jsx'));
const working=['queued','processing','generated'];
const previewable=['awaiting-approval','published','rejected','removed'];

export function Generation({user,store}) {
  const [url]=useSearchParams();
  const [chosen,setChosen]=useState(url.get('product')||''),[q,setQ]=useState(''),[photos,setPhotos]=useState([]);
  const [preview,setPreview]=useState(null),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const action=useAction();
  const products=useAdmin('model-products','/admin/products?'+parameters({q,limit:100}));
  const detail=useAdmin('model-product','/admin/products/item/'+chosen,!!chosen);
  const jobs=useQuery({queryKey:['admin','model-jobs'],queryFn:()=>api('/admin/3d-jobs'),
    refetchInterval:query=>query.state.data?.jobs.some(job=>working.includes(job.status))?1800:6000});
  const product=detail.data;
  const available=[...new Set([...(product?.images||[]),...(product?.spinImages||[])])].filter(src=>/^\/uploads\/[^/]+\.(?:jpg|webp|png)$/.test(src));
  const execute=async work=>{
    setSaving(true);setError('');
    try{await action(work);await jobs.refetch();}
    catch(error){setError(error.message);}
    finally{setSaving(false);}
  };
  const open=job=>setPreview({_id:job.id,name:(job.product?.name||'Product')+' · draft',images:[job.photos[0]],modelPath:'/api/v1/admin/3d-jobs/'+job.id+'/preview',modelIllustrative:true,modelSource:'generated',spinImages:[]});
  return <Page title="3D generation" description="Generate approximate previews from product photographs, then review and publish them.">
    <Data query={jobs} loading="generation">{data=><>
      <Panel title="New generation" aside={<Sparkles size={18} className="text-accent"/>}>
        {!data.configured&&<p className="mb-4 rounded-xl border border-line bg-tint p-3 text-sm">No local engine is configured. The showroom can still display photo tilt and zoom. Original photos and approved models stay available.</p>}
        <div className="grid gap-3 md:grid-cols-2"><div className="search"><Search size={16}/><input aria-label="Search generation products" value={q} placeholder="Find a product by name or SKU" onChange={event=>setQ(event.target.value)}/></div>
          <Field label="Product"><Select value={chosen} onChange={event=>{setChosen(event.target.value);setPhotos([]);}}><option value="">Select a product</option>
            {chosen&&product&&!products.data?.items.some(row=>row._id===chosen)&&<option value={chosen}>{product.name}</option>}
            {products.data?.items.map(row=><option key={row._id} value={row._id}>{row.name} · {row.sku}</option>)}</Select></Field></div>
        {product&&available.length===0&&<p className="mt-3 text-sm text-muted">This product has no uploaded photographs. Add photographs in the product editor.</p>}
        {available.length>0&&<>
          <p className="mt-3 text-sm text-muted">Select one to six views. The configured engine determines whether it can use multiple angles.</p>
          <div className="my-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">{available.map((src,index)=><label key={src} className="grid cursor-pointer gap-2 rounded-xl border border-line p-2">
            <img src={src} alt={'Source photo '+(index+1)} className="aspect-square w-full rounded-lg bg-soft object-contain"/>
            <span className="text-xs"><input type="checkbox" checked={photos.includes(src)} disabled={!photos.includes(src)&&photos.length>=6} onChange={event=>setPhotos(event.target.checked?[...photos,src]:photos.filter(item=>item!==src))}/> Photo {index+1}</span></label>)}</div>
        </>}
        <button className="primary" disabled={!data.configured||!chosen||!photos.length||saving} onClick={()=>execute(()=>send('/admin/3d-jobs',{product:chosen,photos}))}><Box size={17}/> Queue generation</button>
      </Panel>
      <Panel title="Job history" aside={<button className="secondary" onClick={()=>jobs.refetch()}><RefreshCw size={16}/> Refresh</button>}>
        {error&&<p role="alert" className="form-error mb-3">{error}</p>}
        {!data.jobs.length?<p className="text-sm text-muted">No generation jobs yet.</p>:<div className="grid gap-3">{data.jobs.map(job=><article className="grid gap-2 rounded-2xl border border-line bg-soft p-3" key={job.id}>
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{job.product?.name || 'Archived product'}</strong>{status(job.status)}</div>
          <p className="text-xs text-muted">{timestamp(job.createdAt)} · {job.attempts} attempts</p>
          {working.includes(job.status)&&<div><progress aria-label="Generation progress" className="w-full accent-[var(--accent)]" value={job.progress} max={100}/><p className="text-xs text-muted">{job.cancelRequested?'Cancellation requested':job.status==='processing'?'Local engine is processing':'Waiting for the worker'}</p></div>}
          {job.error&&<p className="text-sm text-danger">{job.error}</p>}
          <div className="flex flex-wrap gap-2">
            {previewable.includes(job.status)&&<button className="secondary" onClick={()=>open(job)}>Preview model</button>}
            {['queued','processing'].includes(job.status)&&<button className="secondary" disabled={saving||job.cancelRequested} onClick={()=>execute(()=>send('/admin/3d-jobs/'+job.id+'/cancel'))}>Cancel job</button>}
            {['failed','cancelled'].includes(job.status)&&<button className="secondary" disabled={saving||!data.configured} onClick={()=>execute(()=>send('/admin/3d-jobs/'+job.id+'/retry'))}>Retry</button>}
            {previewable.includes(job.status)&&<button className="secondary" disabled={saving||!data.configured} onClick={()=>execute(()=>send('/admin/3d-jobs',{product:job.product._id,photos:job.photos}))}>Regenerate</button>}
            {user.role==='Owner'&&job.status==='awaiting-approval'&&<><button className="primary" disabled={saving} onClick={()=>execute(()=>send('/admin/3d-jobs/'+job.id+'/publish'))}>Approve and publish</button><button className="secondary" disabled={saving} onClick={()=>execute(()=>send('/admin/3d-jobs/'+job.id+'/reject'))}>Reject</button></>}
            {user.role==='Owner'&&job.status==='published'&&<button className="secondary" disabled={saving} onClick={()=>execute(()=>send('/admin/3d-jobs/'+job.id+'/remove'))}>Unpublish model</button>}
          </div>
        </article>)}</div>}
      </Panel>
    </>}</Data>
    {preview&&<Suspense fallback={null}><ProductViewer product={preview} categories={[]} locale={store.locale} onClose={()=>setPreview(null)}/></Suspense>}
  </Page>;
}
