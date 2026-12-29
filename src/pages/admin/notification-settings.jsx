import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { feedbackOf,noticeKinds } from '../../../Shared/feedback.mjs';
import { send } from '../../services/api.js';
import { useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data,Panel } from '../../components/admin/shared.jsx';
import { FeedbackControls,defaultsForForm } from '../../components/common/feedback-controls.jsx';

const alertLabels={'shopping-request':'New shopping request alerts','new-sale':'Payment success alerts',
  'low-stock':'Low stock alerts','out-of-stock':'Out-of-stock alerts','whatsapp-delivery':'WhatsApp delivery alerts'};

export function NotificationSettings({user}) {
  const data=useAdmin('notification-defaults','/admin/notification-defaults');
  return <div>
    <Data query={data} loading="switches">{defaults=><Settings user={user} defaults={defaults}/>}</Data>
  </div>;
}
function Settings({user,defaults}) {
  const [person,setPerson]=useState(null),[store,setStore]=useState(null),[busy,setBusy]=useState(false);
  const value=person||feedbackOf(defaults,user.notifications);
  const global=store||feedbackOf(defaults);
  const client=useQueryClient(),action=useAction();
  const save=async (globalDefaults=false,reset=false)=>{
    setBusy(true);
    try {
      if(globalDefaults){const saved=await action(()=>send('/admin/notification-defaults',global,'PUT'),'Store defaults saved');setStore(saved);}
      else {
        const payload={...value};delete payload.desktopAllowed;
        const saved=await action(()=>send('/admin/notifications/preferences',reset?{}:payload,'PUT'),'Notification preferences saved');
        client.setQueryData(['session','staff'],{...user,notifications:saved});
        setPerson(null);
      }
    }catch{/* The shared action displays the error. */}finally{setBusy(false);}
  };
  return <div className="grid gap-4">
    <Panel title="My preferences" aside={<button className="primary" disabled={busy} onClick={()=>void save()}>Save preferences</button>}>
      <label className="mb-3 flex gap-2 text-sm"><input type="checkbox" checked={value.enabled} onChange={event=>setPerson({...value,enabled:event.target.checked})}/> Enable Notifications</label>
      <FeedbackControls value={value} onChange={setPerson} onReset={()=>void save(false,true)}/>
      <details className="mt-4 rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-semibold">Hide alert categories from my inbox</summary>
        <div className="check-grid mt-3">{noticeKinds.map(kind=><label key={kind}><input type="checkbox" checked={value.muted.includes(kind)} onChange={e=>setPerson({...value,muted:e.target.checked?[...value.muted,kind]:value.muted.filter(key=>key!==kind)})}/> {alertLabels[kind]||kind.replaceAll('-',' ')}</label>)}</div>
      </details>
    </Panel>
    {user.role==='Owner'&&<Panel title="Store-wide defaults" aside={<button className="primary" disabled={busy} onClick={()=>void save(true)}>Save store defaults</button>}>
      <label className="mb-3 flex gap-2 text-sm"><input type="checkbox" checked={global.enabled} onChange={event=>setStore({...global,enabled:event.target.checked})}/> Enable Notifications by default</label>
      <FeedbackControls value={global} onChange={setStore} onReset={()=>setStore(defaultsForForm)} storeWide/>
      <p className="mt-3 text-xs text-muted">Browser notifications require each staff device to grant permission. Alerts from this app appear while the staff page is open.</p>
    </Panel>}
  </div>;
}

