import { useEffect,useId,useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion,useReducedMotion } from 'framer-motion';
import { Accessibility,Bell,ChevronDown,LockKeyhole,MessageCircle,ShoppingBag,Store } from 'lucide-react';
import { parameters,send } from '../../services/api.js';
import { Field,useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data,Page,Panel } from '../../components/admin/shared.jsx';
import { CustomerShopping,LoginSettings,SettingSwitch } from './customer-shopping.jsx';
import { BrandingPage } from './branding.jsx';
import { NotificationSettings } from './notification-settings.jsx';
import { WhatsappSettings } from './whatsapp-settings.jsx';

const cards=[
  ['shopping','Customer Shopping Controls','Manage how customers browse and shop in your store.',ShoppingBag],
  ['login','Login & Popup Settings','Manage customer authentication and login reminders.',LockKeyhole],
  ['notifications','Notifications & Sound','Manage store alerts, notification sounds and vibration.',Bell],
  ['branding','Store Branding & Footer','Customize your store identity and customer-facing information.',Store],
  ['whatsapp','WhatsApp Billing','Automatically deliver customer invoices through WhatsApp.',MessageCircle],
  ['accessibility','Accessibility & Voice','Manage voice assistance, language and accessibility preferences.',Accessibility],
];
export function CustomerExperience({user,store}) {
  const [params]=useSearchParams();
  const owner=user.role==='Owner';
  const manager=owner||user.role==='Admin';
  const content={
    ...(manager&&{shopping:<><CustomerShopping/>{owner&&<ExperienceOptions type="shopping"/>}</>,login:<LoginSettings/>,whatsapp:<WhatsappSettings/>}),
    notifications:<NotificationSettings user={user}/>,
    ...(owner&&{branding:<BrandingPage store={store}/>,accessibility:<ExperienceOptions type="accessibility"/>}),
  };
  return <Page title="Customer Experience" description="Manage customer shopping, store preferences, notifications and billing from one place.">
    <div className="grid min-w-0 gap-2.5">
      {cards.filter(([key])=>content[key]).map(([key,title,description,Icon])=><Accordion key={key} title={title} description={description} Icon={Icon} startOpen={params.get('section')===key}>{content[key]}</Accordion>)}
    </div>
  </Page>;
}
function Accordion({title,description,Icon,startOpen,children}) {
  const [open,setOpen]=useState(startOpen);
  const [mounted,mount]=useState(startOpen);
  const id=useId();
  useEffect(()=>{if(startOpen){mount(true);setOpen(true);}},[startOpen]);
  const reduced=useReducedMotion();
  return <section className="experience-card">
    <h2><button type="button" className="experience-trigger" id={id+'-header'} aria-labelledby={id+'-title'} aria-describedby={id+'-description'} aria-expanded={open} aria-controls={id} onClick={()=>{mount(true);setOpen(value=>!value);}}>
      <span className="experience-icon"><Icon size={21}/></span>
      <span className="min-w-0"><strong id={id+'-title'} className="block">{title}</strong><span id={id+'-description'} className="block text-xs font-normal text-muted sm:text-sm">{description}</span></span>
      <motion.span aria-hidden="true" initial={false} animate={{rotate:open?180:0}} transition={{duration:reduced?0:.2}}><ChevronDown size={18}/></motion.span>
    </button></h2>
    <motion.div id={id} role="region" aria-labelledby={id+'-header'} aria-hidden={!open} inert={!open} initial={false}
      animate={{height:open?'auto':0,opacity:open?1:0}} transition={{duration:reduced?0:.22}} className="min-w-0 overflow-hidden">
      {mounted&&<div className="experience-body">{children}</div>}
    </motion.div>
  </section>;
}

const catalogue=[
  ['prices','Display prices','Show prices and price filters in the catalogue.'],['recentlyViewed','Recently viewed','Let customers revisit inspected products.'],
  ['favourites','Favourites','Allow bookmarking products.'],['slideshow','Image slideshows','Rotate visible product photos.'],
  ['viewer3D','Interactive product viewer','Show approved models and photo previews.'],['autoGenerate3D','Automatic 3D generation','Queue photos for the configured local engine.'],
  ['offers','Offers and deals','Show active offers.'],['promotions','Promotional banners','Show rotating showroom highlights.'],
];
const accessibility=[
  ['voiceAssistant','Enable Voice Assistance','Offer spoken help.'],['productNarration','Enable Product Narration','Show the listen control on products.'],
  ['voiceSearch','Enable Voice Search','Offer microphone search on supported devices.'],['fullscreen','Fullscreen kiosk','Offer a fullscreen showroom control.'],
  ['animations','Website animations','Enable showroom transitions and decorative motion.'],
];
export function ExperienceOptions({type}) {
  const query=useAdmin('experience','/admin/customer-experience');
  return <Data query={query}>{data=><Preferences data={data} type={type}/>}</Data>;
}
function Preferences({data,type}) {
  const [changes,setChanges]=useState({}),[busy,setBusy]=useState(false);
  const [search,setSearch]=useState('');
  const action=useAction();
  const settings={...data.settings,...changes};
  const catalogueCard=type==='shopping';
  const photoProducts=useAdmin('hero-products','/admin/products?'+parameters({photos:'only',status:'active',q:search,limit:30}),catalogueCard);
  const selectedProduct=useAdmin('hero-product','/admin/products/item/'+settings.heroProduct,catalogueCard&&!!settings.heroProduct);
  const set=(key,value)=>setChanges(current=>({...current,[key]:value}));
  const fields=catalogueCard?catalogue:accessibility;
  const select=(key,label,options)=> <Field label={label}><select value={settings[key]} onChange={event=>set(key,typeof settings[key]==='number'?Number(event.target.value):event.target.value)}>
    {options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></Field>;
  const range=(key,label,min,max,step)=> <Field label={label+' · '+settings[key]} type="range" className="accent-[var(--accent)]" min={min} max={max} step={step} value={settings[key]} onChange={event=>set(key,Number(event.target.value))}/>;
  const relevant=[...fields.map(([key])=>key),...(catalogueCard?['heroProduct','stockDisplay','cardSize','columns','slideshowMs','requestExpirationMinutes']:['theme','language','animationIntensity','inactivityMinutes','voiceSpeed','voiceVolume'])];
  return <form className="grid gap-3" onSubmit={async event=>{
    event.preventDefault();setBusy(true);
    try{await action(()=>send('/admin/customer-experience',changes,'PUT'),'Customer experience saved');setChanges({});}
    catch{/* The shared action displays the error. */}finally{setBusy(false);}
  }}>
    <Panel title={catalogueCard?'Catalogue and product display':'Voice and display preferences'}>
      {fields.map(([key,label,description])=><SettingSwitch key={key} {...{label,description}} checked={settings[key]} disabled={key==='productNarration'&&!settings.voiceAssistant} onChange={value=>set(key,value)}/>)}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {catalogueCard?<>{select('stockDisplay','Out-of-stock visibility',[['show','Show in normal order'],['last','Move to end'],['hide','Hide from catalogue']])}
        {select('cardSize','Product card size',[['compact','Compact'],['large','Large'],['gallery','Gallery']])}
        {select('columns','Landscape product columns',[[2,'Two'],[3,'Three']])}
        {range('slideshowMs','Image slideshow interval (ms)',1500,6000,100)}
        {range('requestExpirationMinutes','Shopping request expiration (minutes)',5,720,5)}
        <Field label="Find photographed products" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Product name or SKU"/>
        {select('heroProduct','Homepage product',[['','Showroom illustration'],...(settings.heroProduct&&!photoProducts.data?.items.some(row=>row._id===settings.heroProduct)?[[settings.heroProduct,selectedProduct.data?.name||'Saved product']]:[]),...(photoProducts.data?.items.map(row=>[row._id,row.name])||[])])}
        <p className="self-center text-xs text-muted">{data.generationConfigured?'A local 3D engine is configured.':'Photo previews are available. New models need a local 3D engine.'}</p>
      </>:<>{select('theme','Default theme',[['system','Follow device'],['dark','Royal Obsidian'],['light','Ivory Luxe']])}
        {select('language','Default language',[['en','English'],['hi','हिन्दी']])}
        {range('voiceSpeed','Voice speed',.6,1.6,.1)}{range('voiceVolume','Voice volume (%)',0,100,1)}
        {range('animationIntensity','Animation intensity (%)',0,100,5)}{range('inactivityMinutes','Customer inactivity timeout (minutes)',1,30,1)}
      </>}
      </div>
    </Panel>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className="secondary" onClick={()=>setChanges(Object.fromEntries(relevant.map(key=>[key,data.defaults[key]])))}>Restore section defaults</button>
      <button className="primary" disabled={busy||!Object.keys(changes).length}>{busy?'Saving…':'Save Changes'}</button></div>
  </form>;
}
