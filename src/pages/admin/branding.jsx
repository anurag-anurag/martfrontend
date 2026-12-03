import { useState } from 'react';
import { Save } from 'lucide-react';
import { send } from '../../services/api.js';
import { Field,useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data,Panel,PhotoInput } from '../../components/admin/shared.jsx';
import { StoreFooter } from '../../components/customer/store-footer.jsx';
import { StartupPreviewButton } from '../../components/common/startup-preview.jsx';

const identity=[['storeName','Store name'],['tagline','Store tagline'],['description','Store description'],['phone','Public phone','tel'],
  ['whatsapp','WhatsApp number with country code','tel'],['email','Public email','email'],['address','Public address'],['maps','Google Maps URL','url'],
  ['opens','Opening time','time'],['closes','Closing time','time']];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const socials=[['instagram','Instagram'],['facebook','Facebook'],['github','GitHub'],['linkedin','LinkedIn']];
const policies=[['faq','Frequently asked questions'],['support','Help and support'],['privacy','Privacy policy'],['terms','Terms and conditions'],['returns','Return and refund policy']];
export function BrandingPage({store}) {
  const query=useAdmin('branding','/admin/store-branding');
  const categories=useAdmin('categories','/admin/categories');
  return <div>
    <Data query={query}>{data=><BrandingForm initial={data} store={store} categories={categories.data?.filter(row=>row.active)||[]}/>}</Data>
  </div>;
}
function BrandingForm({initial,store,categories}) {
  const [data,setData]=useState(initial),[busy,setBusy]=useState(false);
  const action=useAction();
  const set=(key,value)=>setData(row=>({...row,[key]:value}));
  const nested=(group,key,value)=>setData(row=>({...row,[group]:{...row[group],[key]:value}}));
  const social=(group,prefix)=>socials.map(([key,label])=><Field key={key} label={prefix+' '+label+' URL'} type="url" maxLength={400} value={data[group][key]} onChange={e=>nested(group,key,e.target.value)}/>);
  return <form className="grid gap-4" onSubmit={async e=>{e.preventDefault();setBusy(true);try{setData(await action(()=>send('/admin/store-branding',data,'PUT'),'Store branding saved'));}catch{/* The shared action displays the error. */}finally{setBusy(false);}}}>
    <Panel title="Public store identity" aside={<StartupPreviewButton settings={{...store,branding:data}}/>}><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {identity.map(([key,label,type])=><Field key={key} label={label} type={type||'text'} required={key==='storeName'} value={data[key]} onChange={e=>set(key,e.target.value)}/>)}
      <Field label="Weekly closing day"><select value={data.closedDay} onChange={e=>set('closedDay',e.target.value)}><option value="">None specified</option>{days.map(day=><option key={day}>{day}</option>)}</select></Field>
      {social('storeSocial','Store')}
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Store logo</h3><PhotoInput images={data.storeLogo?[data.storeLogo]:[]} onChange={images=>set('storeLogo',images[0]||'')}/></div>
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Favicon</h3><PhotoInput images={data.favicon?[data.favicon]:[]} onChange={images=>set('favicon',images[0]||'')}/><p className="mt-1 text-sm text-muted">Uses the store logo when left blank.</p></div>
      {[['brandColor','Primary splash color','#7254a3'],['accentColor','Splash accent color','#b68a48']].map(([key,title,base])=><div key={key} className="flex items-end gap-2">
        <Field label={title} type="color" value={data[key]||base} onChange={e=>set(key,e.target.value)}/>
        <button type="button" className="secondary shrink-0" disabled={!data[key]} onClick={()=>set(key,'')}>Use theme</button>
      </div>)}
    </div></Panel>
    <Panel title="Developer branding"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Developer brand" required maxLength={60} value={data.developerName} onChange={e=>set('developerName',e.target.value)}/>
      <Field label="Developer email" type="email" value={data.developerEmail} onChange={e=>set('developerEmail',e.target.value)}/>
      <Field label="Developer portfolio" type="url" value={data.portfolio} onChange={e=>set('portfolio',e.target.value)}/>
      {social('developerSocial','Developer')}
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Developer logo</h3><PhotoInput images={data.developerLogo?[data.developerLogo]:[]} onChange={images=>set('developerLogo',images[0]||'')}/></div>
    </div></Panel>
    <Panel title="Published support and policies">
      <p className="mb-3 text-sm text-muted">Only enter text approved for public display. Blank fields hide their links.</p>
      <div className="grid gap-3 sm:grid-cols-2">{policies.map(([key,label])=><Field label={label} key={key}><textarea value={data.policies[key]} maxLength={6000} onChange={e=>nested('policies',key,e.target.value)}/></Field>)}</div>
    </Panel>
    <Panel title="Footer display" aside={<button className="primary" disabled={busy}><Save size={17}/>{busy?'Saving…':'Save branding'}</button>}>
      <div className="check-grid">{[['showFooter','Show footer'],['animateFooter','Animate footer'],['showDeveloper','Show developer branding']].map(([key,label])=><label key={key}><input type="checkbox" checked={data[key]} onChange={e=>set(key,e.target.checked)}/> {label}</label>)}</div>
    </Panel>
    <Panel title="Live footer preview"><StoreFooter preview settings={{...store,branding:data}} categories={categories}/></Panel>
  </form>;
}
