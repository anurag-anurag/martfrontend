import { useState } from 'react';
import { Save } from 'lucide-react';
import { send } from '../../services/api.js';
import { Field,useAction,useAdmin,Select } from '../../components/ui/index.jsx';
import { Data,Panel,PhotoInput } from '../../components/admin/shared.jsx';
import { StoreFooter } from '../../components/customer/store-footer.jsx';
import { StartupPreviewButton } from '../../components/common/startup-preview.jsx';

const identity=[
  ['storeName','Store name',{placeholder:'Surya General Store'}],
  ['tagline','Store tagline',{placeholder:'Your neighbourhood general store'}],
  ['description','Store description',{placeholder:'Groceries, beauty and everyday essentials'}],
  ['phone','Public phone',{type:'tel',placeholder:'9876543210'}],
  ['whatsapp','WhatsApp number with country code',{type:'tel',placeholder:'+91 9876543210'}],
  ['email','Public email',{type:'email',placeholder:'shop@example.com'}],
  ['address','Public address',{placeholder:'12 Market Road, Lucknow, 226001'}],
  ['maps','Google Maps URL',{type:'url',placeholder:'https://maps.app.goo.gl/…'}],
  ['opens','Opening time',{type:'time',hint:'09:00'}],
  ['closes','Closing time',{type:'time',hint:'20:00'}],
];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const socials=[
  ['instagram','Instagram','https://www.instagram.com/your-store'],
  ['facebook','Facebook','https://www.facebook.com/your-store'],
  ['github','GitHub','https://github.com/your-profile'],
  ['linkedin','LinkedIn','https://www.linkedin.com/company/your-store'],
];
const policies=[
  ['faq','Frequently asked questions','How do I collect my order?'],
  ['support','Help and support','How customers can contact the store for help'],
  ['privacy','Privacy policy','How customer information is collected and used'],
  ['terms','Terms and conditions','Store rules for orders and pickups'],
  ['returns','Return and refund policy','Which items can be returned and how'],
];
export function BrandingPage({store}) {
  const query=useAdmin('branding','/admin/store-branding');
  const categories=useAdmin('categories','/admin/categories');
  return <div>
    <Data query={query} loading="form">{data=><BrandingForm initial={data} store={store} categories={categories.data?.filter(row=>row.active)||[]}/>}</Data>
  </div>;
}
function BrandingForm({initial,store,categories}) {
  const [data,setData]=useState(initial),[busy,setBusy]=useState(false);
  const action=useAction();
  const set=(key,value)=>setData(row=>({...row,[key]:value}));
  const nested=(group,key,value)=>setData(row=>({...row,[group]:{...row[group],[key]:value}}));
  const social=(group,prefix)=>socials.map(([key,label,example])=><Field key={key} label={prefix+' '+label+' URL'} type="url" placeholder={example} maxLength={400} value={data[group][key]} onChange={e=>nested(group,key,e.target.value)}/>);
  return <form className="grid gap-4" onSubmit={async e=>{e.preventDefault();setBusy(true);try{setData(await action(()=>send('/admin/store-branding',data,'PUT'),'Store branding saved'));}catch{/* The shared action displays the error. */}finally{setBusy(false);}}}>
    <Panel title="Public store identity" aside={<StartupPreviewButton settings={{...store,branding:data}}/>}><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {identity.map(([key,label,input])=><Field key={key} label={label} {...input} required={key==='storeName'} value={data[key]} onChange={e=>set(key,e.target.value)}/>)}
      <Field label="Weekly closing day"><Select value={data.closedDay} onChange={e=>set('closedDay',e.target.value)}><option value="">None specified</option>{days.map(day=><option key={day}>{day}</option>)}</Select></Field>
      {social('storeSocial','Store')}
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Store logo</h3><PhotoInput images={data.storeLogo?[data.storeLogo]:[]} onChange={images=>set('storeLogo',images[0]||'')}/></div>
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Favicon</h3><PhotoInput images={data.favicon?[data.favicon]:[]} onChange={images=>set('favicon',images[0]||'')}/><p className="mt-1 text-sm text-muted">Uses the store logo when left blank.</p></div>
      {[['brandColor','Primary splash color','#7254a3'],['accentColor','Splash accent color','#b68a48']].map(([key,title,base])=><div key={key} className="flex items-end gap-2">
        <Field label={title} type="color" value={data[key]||base} onChange={e=>set(key,e.target.value)}/>
        <button type="button" className="secondary shrink-0" disabled={!data[key]} onClick={()=>set(key,'')}>Use theme</button>
      </div>)}
    </div></Panel>
    <Panel title="Developer branding"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field placeholder="Studio Surya" label="Developer brand" required maxLength={60} value={data.developerName} onChange={e=>set('developerName',e.target.value)}/>
      <Field placeholder="developer@example.com" label="Developer email" type="email" value={data.developerEmail} onChange={e=>set('developerEmail',e.target.value)}/>
      <Field placeholder="https://portfolio.example.com" label="Developer portfolio" type="url" value={data.portfolio} onChange={e=>set('portfolio',e.target.value)}/>
      {social('developerSocial','Developer')}
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="mb-2">Developer logo</h3><PhotoInput images={data.developerLogo?[data.developerLogo]:[]} onChange={images=>set('developerLogo',images[0]||'')}/></div>
    </div></Panel>
    <Panel title="Published support and policies">
      <p className="mb-3 text-sm text-muted">Only enter text approved for public display. Blank fields hide their links.</p>
      <div className="grid gap-3 sm:grid-cols-2">{policies.map(([key,label,example])=><Field label={label} key={key}><textarea placeholder={example} value={data.policies[key]} maxLength={6000} onChange={e=>nested('policies',key,e.target.value)}/></Field>)}</div>
    </Panel>
    <Panel title="Footer display" aside={<button className="primary" disabled={busy}><Save size={17}/>{busy?'Saving…':'Save branding'}</button>}>
      <div className="check-grid">{[['showFooter','Show footer'],['animateFooter','Animate footer'],['showDeveloper','Show developer branding']].map(([key,label])=><label key={key}><input type="checkbox" checked={data[key]} onChange={e=>set(key,e.target.checked)}/> {label}</label>)}</div>
    </Panel>
    <Panel title="Live footer preview"><StoreFooter preview settings={{...store,branding:data}} categories={categories}/></Panel>
  </form>;
}

