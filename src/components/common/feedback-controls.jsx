import { useState } from 'react';
import { Bell,Rocket,Volume2,VolumeX } from 'lucide-react';
import { feedbackDefaults,feedbackOf,profiles } from '../../../Shared/feedback.mjs';
import { testFeedback,testVibration,useCustomerFeedback } from '../../services/feedback.js';
import { Dialog,Field } from '../ui/index.jsx';

const names={success:'Success',information:'Information',warning:'Warning',error:'Error',critical:'Critical alert',
  'product-added':'Product added','favourite-added':'Favourite added','qr-created':'QR generated','qr-scan':'QR scan','shopping-request':'Shopping request',payment:'Payment recorded',
  'low-stock':'Low stock','out-of-stock':'Out of stock',billing:'Billing confirmation'};
export function FeedbackControls({value,onChange,onReset,device=false,storeWide=false}) {
  const [status,setStatus]=useState('');
  const put=(key,input)=>onChange({...value,[key]:input});
  const checkbox=(key,label)=><label className="flex items-center gap-2"><input type="checkbox" checked={value[key]} onChange={e=>put(key,e.target.checked)}/>{label}</label>;
  const permit=async()=>{
    if(typeof Notification==='undefined'){setStatus('Browser notifications are unavailable on this device.');return;}
    try{
      const permission=await Notification.requestPermission();
      put('desktop',permission==='granted');
      setStatus(permission==='granted'?'Browser notifications are enabled for this session.':'Browser notifications were denied. In-app alerts remain available.');
    }catch{setStatus('Browser notifications are unavailable here.');}
  };
  return <section className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">{checkbox('sound','Enable notification sounds')}{checkbox('vibration','Enable vibration')}
      {checkbox('critical','Allow critical alerts during quiet hours')}
      {storeWide&&checkbox('desktopAllowed','Allow staff browser notifications')}
      {!device&&!storeWide&&value.desktopAllowed&&<button type="button" className="secondary w-fit" onClick={()=>value.desktop?put('desktop',false):void permit()}><Bell size={16}/>{value.desktop?'Disable browser notifications':'Enable browser notifications'}</button>}
    </div>
    <div className="grid gap-3 sm:grid-cols-3"><Field label={'Master volume · '+value.volume+'%'} type="range" className="w-full accent-[var(--accent)]" min={0} max={100} value={value.volume} onChange={e=>put('volume',Number(e.target.value))}/>
      <Field label="Quiet hours start" type="time" value={value.quietStart} onChange={e=>put('quietStart',e.target.value)}/>
      <Field label="Quiet hours end" type="time" value={value.quietEnd} onChange={e=>put('quietEnd',e.target.value)}/></div>
    {!device&&<details className="rounded-xl border border-line bg-soft p-3"><summary className="cursor-pointer font-semibold">Sound and vibration by event</summary>
      <div className="check-grid mt-3">{profiles.map(key=><label key={key}><input type="checkbox" checked={value.profiles[key]!==false} onChange={e=>put('profiles',{...value.profiles,[key]:e.target.checked})}/> {names[key]}</label>)}</div></details>}
    <div className="flex flex-wrap gap-2">
      {[['success','Test Success Sound'],['warning','Test Warning Sound'],['error','Test Error Sound'],['shopping-request','Test Notification Bell']].map(([key,label])=><button key={key} type="button" className="secondary" onClick={()=>void testFeedback(key,value.volume)}>{label}</button>)}
      <button type="button" className="secondary" onClick={()=>setStatus(testVibration()?'Vibration test sent.':'Vibration is unavailable on this device.')}><Rocket size={15}/>Test Vibration</button>
      <button type="button" className="secondary" onClick={()=>onChange({...value,sound:false,vibration:false,desktop:false})}>Mute All</button>
      <button type="button" className="text-button" onClick={onReset}>Reset Preferences</button>
    </div>
    {status&&<p role="status" className="text-sm text-muted">{status}</p>}
  </section>;
}
export function CustomerFeedback({defaults,locale}) {
  const [open,setOpen]=useState(false);
  const {personal,save}=useCustomerFeedback();
  const value=feedbackOf(defaults,personal);
  const label=locale==='hi'?'सूचना ध्वनि और कंपन':'Notification sound and vibration';
  return <><button className="icon-button header-icon" aria-label={label} title={label} onClick={()=>setOpen(true)}>{value.sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
    {open&&<Dialog title={label} onClose={()=>setOpen(false)}><FeedbackControls value={value} onChange={save} onReset={()=>save({})} device/></Dialog>}</>;
}
export const defaultsForForm={...feedbackDefaults};
