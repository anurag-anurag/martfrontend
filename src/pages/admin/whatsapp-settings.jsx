import { useState } from 'react';
import { send } from '../../services/api.js';
import { Field,useAction,useAdmin,Select } from '../../components/ui/index.jsx';
import { Data,Panel } from '../../components/admin/shared.jsx';
import { SettingSwitch } from './customer-shopping.jsx';

const path='/admin/whatsapp-billing';
export function WhatsappSettings() {
  const query=useAdmin('whatsapp-billing',path);
  return <Data query={query} loading="form">{data=><BillingConfiguration data={data}/>}</Data>;
}
function BillingConfiguration({data}) {
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(''),[connection,setConnection]=useState(''),[number,setNumber]=useState('');
  const action=useAction();
  const settings=draft||data.settings;
  const cloud=settings.mode==='cloud';
  const savedCloud=data.settings.mode==='cloud';
  const set=(key,value)=>setDraft({...settings,[key]:value});
  async function run(key,work,label) {
    setBusy(key);
    try{return await action(work,label);}
    catch{return null;}
    finally{setBusy('');}
  }
  return <div className="grid gap-3">
    <form onSubmit={async event=>{
      event.preventDefault();
      if(await run('save',()=>send(path,settings,'PUT'),'WhatsApp billing settings saved')){
        setDraft(null);setConnection('');
      }
    }}>
      <Panel title="WhatsApp delivery">
        <Field label="WhatsApp Billing Mode">
          <Select value={settings.mode} onChange={event=>set('mode',event.target.value)} disabled={!!busy}>
            <option value="free">Free WhatsApp Sharing</option>
            <option value="cloud">Official Automatic Cloud API</option>
            <option value="disabled">Disabled</option>
          </Select>
        </Field>
        {settings.mode==='free'&&<p className="mt-2 text-sm text-muted">Staff open the customer’s WhatsApp chat and send the message. They can share the invoice PDF from a supported device or download and attach it. Cloud sends and retries are paused.</p>}
        {settings.mode==='disabled'&&<p className="mt-2 text-sm text-muted">WhatsApp actions are hidden. Invoices can still be downloaded and printed.</p>}
        {cloud&&<>
          <div className="mt-3 divide-y divide-line">
            <SettingSwitch label="Send PDF Invoice" description="Use a document-header template when enabled and a text-only template when disabled." checked={settings.pdf} onChange={value=>set('pdf',value)}/>
            <SettingSwitch label="Enable Automatic Retry" description="Retry temporary failures when Meta has not accepted the message." checked={settings.retry} onChange={value=>set('retry',value)}/>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field placeholder="sales_invoice_en" label="Approved English template name" required pattern="[a-z0-9_]+" value={settings.english} onChange={event=>set('english',event.target.value)}/>
            <Field placeholder="sales_invoice_hi" label="Approved Hindi template name (optional)" pattern="[a-z0-9_]+" value={settings.hindi} onChange={event=>set('hindi',event.target.value)}/>
          </div>
          <p className="mt-2 text-xs text-muted">Use English (India) or Hindi. Template variables are customer, store, invoice number, total paid and payment method.</p>
          {!savedCloud&&<p className="mt-2 text-xs text-muted">Saving this mode enables automatic delivery for consented, fully paid invoices and resumes any paused Cloud jobs.</p>}
        </>}
        <button className="primary mt-3" disabled={!!busy||!draft}>{busy==='save'?'Saving…':'Save WhatsApp settings'}</button>
      </Panel>
    </form>
    {cloud&&<Panel title="WhatsApp Connection Status">
      <p className="text-sm" role="status">{!savedCloud?'Save Cloud API mode to test the connection.':connection||(data.configured?'Credentials configured. Test to verify the connection.':'Not Configured')}</p>
      <button type="button" className="secondary mt-3" disabled={!!busy||!savedCloud||!data.configured} onClick={async()=>{
        const result=await run('connection',()=>send(path+'/test-connection',{}),null);
        setConnection(result?'Connected'+(result.displayNumber?' · '+result.displayNumber:''):'Connection could not be verified.');
      }}>{busy==='connection'?'Checking…':'Test WhatsApp Connection'}</button>
      <form className="mt-4 grid items-end gap-2 sm:grid-cols-[1fr_auto]" onSubmit={async event=>{
        event.preventDefault();await run('test',()=>send(path+'/test-invoice',{number}),'Test invoice queued. Track delivery in Sales & returns.');
      }}>
        <Field placeholder="INV-000123" label="Consented test invoice number" maxLength={100} value={number} onChange={event=>setNumber(event.target.value)}/>
        <button className="secondary" disabled={!!busy||!savedCloud||!data.configured||!data.testRecipientConfigured||!number.trim()}>{busy==='test'?'Queuing…':'Send Test Invoice'}</button>
      </form>
      <p className="mt-2 text-xs text-muted">Use a paid test invoice for the configured Meta test recipient.</p>
    </Panel>}
  </div>;
}
