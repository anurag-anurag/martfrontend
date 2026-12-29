import { useState } from 'react';
import { Save } from 'lucide-react';
import { send } from '../../services/api.js';
import { Field,useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data } from '../../components/admin/shared.jsx';

const path='/admin/customer-shopping-controls';
export function SettingSwitch({label,description,checked,disabled,onChange,name,defaultChecked}) {
  return <label className="setting-switch">
    <span className="min-w-0"><strong className="block text-sm">{label}</strong>{description&&<small className="block text-xs text-muted">{description}</small>}</span>
    <span className="setting-toggle"><input type="checkbox" role="switch" aria-label={label} name={name} defaultChecked={defaultChecked} checked={onChange?!!checked:undefined} disabled={disabled} onChange={onChange&&((event)=>onChange(event.target.checked))}/><span aria-hidden="true"/></span>
  </label>;
}
export function CustomerShopping() {return <ShoppingSettings/>;}
export function LoginSettings() {return <ShoppingSettings login/>;}
function ShoppingSettings({login}) {
  const query=useAdmin('customer-shopping',path);
  return <Data query={query} loading="switches">{settings=><ShoppingForm settings={settings} login={login}/>}</Data>;
}
function ShoppingForm({settings,login}) {
  const [changes,setChanges]=useState({}),[busy,setBusy]=useState(false);
  const action=useAction();
  const value={...settings,...changes};
  const set=(key,next)=>setChanges(current=>({...current,[key]:next}));
  const field=(key,label,description,disabled=false)=><SettingSwitch {...{label,description,disabled}} checked={value[key]} onChange={next=>set(key,next)}/>;
  const shopping=value.shoppingEnabled,bag=shopping&&value.shoppingBag;
  return <form className="grid gap-2" onSubmit={async event=>{
    event.preventDefault();setBusy(true);
    try{await action(()=>send(path,changes,'PUT'),login?'Login settings saved':'Shopping controls saved');setChanges({});}
    catch{/* The shared action displays the error. */}finally{setBusy(false);}
  }}>
    <div className="divide-y divide-line">
    {login?<>{field('loginReminder','Enable Login Reminder','Show a sign-in invitation on the storefront.')}
      <div className="py-3"><Field placeholder="10" label="Login reminder delay (seconds)" type="number" min={1} max={120} step={1} required disabled={!value.loginReminder} value={value.loginReminderSeconds} onChange={e=>set('loginReminderSeconds',e.target.value===''?'':Number(e.target.value))}/></div>
      <SettingSwitch label="Show Once Per Page Load" description="Reloading the browser starts a new reminder window." checked disabled/>
      {field('allowContinueGuest','Allow Continue as Guest','Show the guest action when guest browsing and shopping rules allow it.',!value.guestBrowsing)}
      {field('loginAnimations','Enable Login Animations','Animate the welcome prompt while respecting reduced motion.')}
      {field('registration','Customer registration','Allow visitors to create a customer account.')}
      {field('guestBrowsing','Guest browsing','Allow visitors to view the catalogue before signing in.')}
    </>:<>
      <fieldset className="grid gap-2 border-b border-line pb-3 sm:grid-cols-2" aria-label="Shopping mode">
        {[['Enable Customer Shopping',true],['Catalogue Only Mode',false]].map(([label,mode])=><label key={label} className="flex items-center gap-2 rounded-xl border border-line bg-soft p-3"><input type="radio" name="shopping-mode" checked={shopping===mode} onChange={()=>set('shoppingEnabled',mode)}/>{label}</label>)}
      </fieldset>
      {field('shoppingBag','Enable Shopping Bag','Let customers add, review and submit products.',!shopping)}
      <fieldset className="grid gap-2 border-b border-line py-3 sm:grid-cols-2" aria-label="Shopping access">
        {[['Allow Guest Shopping',true],['Require Customer Login',false]].map(([label,mode])=><label key={label} className="flex items-center gap-2 rounded-xl border border-line bg-soft p-3"><input type="radio" name="guest-mode" disabled={!bag||!value.guestBrowsing} checked={(value.guestBrowsing&&value.guestShopping)===mode} onChange={()=>set('guestShopping',mode)}/>{label}</label>)}
      </fieldset>
      {field('qrCheckout','Enable Billing Pass Scanning','Show the CODE 128 billing pass and enable camera scanning. Staff can still enter a reference by hand.',!bag)}
      {field('requireCustomerName','Require Customer Name','Collect a name on each shopping request.',!bag)}
      {field('requireGuestMobile','Require Mobile Number','Require a valid Indian mobile number for guest requests.',!bag||!value.guestBrowsing||!value.guestShopping)}
    </>}
    </div>
    <button className="primary justify-self-end" disabled={busy||!Object.keys(changes).length}><Save size={17}/>{busy?'Saving…':login?'Save login settings':'Save shopping controls'}</button>
  </form>;
}

