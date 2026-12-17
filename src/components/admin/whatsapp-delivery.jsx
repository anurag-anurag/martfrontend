import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { send } from '../../services/api.js';
import { Dialog,Field,useAction } from '../ui/index.jsx';
import { timestamp } from './shared.jsx';

const captions={'not-configured':'Not Configured','not-requested':'Not Requested',pending:'Pending',sending:'Sending',sent:'Sent',delivered:'Delivered',read:'Read',failed:'Failed'};
export function DeliveryStatus({sale}) {
  const row=sale.delivery||{};
  const previous=row.status&&row.status!=='not-requested';
  const paused=['pending','sending'].includes(row.status)&&row.mode!=='cloud';
  const caption=paused?'Cloud queue paused':previous||row.mode==='cloud'?captions[row.status]:row.mode==='disabled'?'Disabled':'Manual sharing';
  return <div className="grid min-w-24 gap-1">
    <span className="status w-fit">{caption||captions['not-requested']}</span>
    {row.lastAttemptAt&&<small className="text-muted">Last attempt {timestamp(row.lastAttemptAt)}</small>}
    {row.failure&&<small className="text-muted">{row.failure}</small>}
  </div>;
}
export function DeliveryActions({sale,onShare}) {
  const {status,mode,configured}=sale.delivery||{};
  const [open,setOpen]=useState(false);
  const manual=mode==='free';
  if(!manual&&(mode!=='cloud'||!configured||['pending','sending'].includes(status)))return null;
  const resend=['failed','sent','delivered','read'].includes(status);
  const label=manual?'Share on WhatsApp':status==='failed'?'Retry delivery':resend?'Resend on WhatsApp':'Send on WhatsApp';
  return <>
    <button type="button" className="invoice-icon invoice-share" title={label} aria-label={label} onClick={manual?onShare:()=>setOpen(true)}>
      <MessageCircle size={17} aria-hidden="true"/>
    </button>
    {open&&<SendInvoice sale={sale} resend={resend} close={()=>setOpen(false)}/>}
  </>;
}
function SendInvoice({sale,resend,close}) {
  const [contact,setContact]=useState({name:sale.buyer?.name||'',mobile:sale.buyer?.mobile||'',consent:false});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const action=useAction();
  const recorded=sale.delivery.consent;
  const set=(key,value)=>setContact(row=>({...row,[key]:value}));
  return <Dialog title={resend?'Resend invoice on WhatsApp':'Send invoice on WhatsApp'} onClose={close}>
    <form className="grid gap-3" onSubmit={async event=>{
      event.preventDefault();setBusy(true);setError('');
      try{await action(()=>send('/admin/sales/'+sale._id+'/whatsapp',recorded?{}:contact),'WhatsApp invoice queued');close();}
      catch(problem){setError(problem.message);}finally{setBusy(false);}
    }}>
      <p className="text-sm">Invoice {sale.number}</p>
      {recorded?<p className="text-sm">{contact.name} · {contact.mobile}</p>:<>
        <Field placeholder="Priya Sharma" label="Customer name" value={contact.name} maxLength={120} onChange={e=>set('name',e.target.value)}/>
        <Field placeholder="9876543210" label="WhatsApp mobile number" type="tel" required value={contact.mobile} maxLength={30} onChange={e=>set('mobile',e.target.value)}/>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={contact.consent} onChange={e=>set('consent',e.target.checked)}/> Customer agreed to receive this invoice on WhatsApp.</label>
      </>}
      {resend&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" required/> I checked the previous delivery status and want to send another copy.</label>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions"><button className="primary" disabled={busy}>{busy?'Queuing…':resend?'Queue resend':'Queue invoice'}</button></div>
    </form>
  </Dialog>;
}
