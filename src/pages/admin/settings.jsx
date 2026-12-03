import { Link } from 'react-router-dom';
import { useState } from 'react';
import { ExternalLink,Plus,Save } from 'lucide-react';
import { milli,paise,parameters,price,qty,send } from "../../services/api.js";
import { Field,useAction,useAdmin } from "../../components/ui/index.jsx";
import { Data,ModalForm,Page,Panel,PhotoInput,Table,day,timestamp,today } from "../../components/admin/shared.jsx";
import { StartupPreviewButton } from '../../components/common/startup-preview.jsx';

export function SettingsPage() {
  const query = useAdmin('settings','/admin/settings');
  return <Page title="Store settings" description="Configure your store identity, invoice formatting and alerts." actions={<Link className="secondary" to="/admin/settings/customer-experience">Customer Experience</Link>}><Data query={query}>{row => <StoreForm key={row.updatedAt} row={row}/>}</Data></Page>;
}
function StoreForm({ row }) {
  const [images,setImages] = useState(row.logo ? [row.logo] : []);
  const [name,setName] = useState(row.name);
  const action = useAction();
  const [busy,setBusy] = useState(false);
  return <form className="grid gap-4" onSubmit={async event => {
    event.preventDefault();setBusy(true);
    const { stock,expiry,supplier,daily,...values } = Object.fromEntries(new FormData(event.currentTarget));
    try {await action(() => send('/admin/settings',{
      ...values,logo:images[0] || '',taxEnabled:values.taxEnabled === 'on',kioskMinutes:row.kioskMinutes,locale:row.locale,theme:row.theme,lowStockDefault:milli(values.lowStockDefault),
      expiryDays:Number(values.expiryDays),reorderMultiplier:Number(values.reorderMultiplier),alerts:{ stock:!!stock,expiry:!!expiry,supplier:!!supplier,daily:!!daily },
    },'PUT'),'Store settings saved');} catch { /* Error is shown by the action. */ }
    finally {setBusy(false);}
  }}>
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
    <Panel title="Shop identity" aside={<StartupPreviewButton settings={{...row,branding:{...row.branding,storeName:name,storeLogo:images[0]||''}}}/>}><div className="grid gap-4"><Field label="Shop name" name="name" required value={name} onChange={event=>setName(event.target.value)}/><Field label="Address"><textarea name="address" defaultValue={row.address}/></Field><Field label="Phone" name="phone" defaultValue={row.phone}/><PhotoInput images={images} onChange={setImages}/></div></Panel>
    <Panel title="Billing and tax"><div className="grid gap-4"><Field label="Currency"><select name="currency" defaultValue={row.currency}>{['INR','USD','EUR','GBP'].map(key => <option key={key}>{key}</option>)}</select></Field><label><input name="taxEnabled" type="checkbox" defaultChecked={row.taxEnabled}/> Enable GST calculation</label><Field label="GSTIN / Tax ID" name="taxId" defaultValue={row.taxId}/><Field label="Invoice prefix" name="invoicePrefix" required defaultValue={row.invoicePrefix}/><Field label="Invoice footer" name="invoiceFooter" defaultValue={row.invoiceFooter}/></div></Panel>
    <Panel title="Inventory and alerts"><div className="grid gap-4"><Field label="Default low-stock threshold" type="number" name="lowStockDefault" min="0" step=".001" required defaultValue={qty(row.lowStockDefault)}/><Field label="Warn before expiry (days)" type="number" name="expiryDays" min="0" max="365" required defaultValue={row.expiryDays}/><Field label="Reorder target × threshold" type="number" name="reorderMultiplier" min="1" max="10" required defaultValue={row.reorderMultiplier}/><div className="check-grid">{[['stock','Stock alerts'],['expiry','Expiry alerts'],['supplier','Supplier reminders'],['daily','Daily summaries']].map(([key,label]) => <label key={key}><input type="checkbox" name={key} defaultChecked={row.alerts[key]}/> {label}</label>)}</div></div></Panel>
    </div>
    <Panel title="Backup and restore"><div className="grid gap-4"><p>Back up the MongoDB database and uploaded photos together. Run backups and restore from the server using MongoDB Database Tools with a restricted account.</p><a className="text-button" href="https://www.mongodb.com/docs/database-tools/mongodump/" target="_blank" rel="noreferrer">MongoDB backup reference <ExternalLink size={15}/></a></div></Panel>
    <div className="flex flex-wrap items-center gap-2.5"><button className="primary" disabled={busy}><Save size={17}/> Save settings</button></div>
  </form>;
}
export function Expenses({ store }) {
  const action = useAction();
  const [range,setRange] = useState({from:'',to:''});
  const [edit,setEdit] = useState(false);
  const query = useAdmin('expenses','/admin/expenses?' + parameters(range));
  return <Page title="Expenses" description="Record operating costs and include them in profit and loss." actions={<button className="primary" onClick={() => setEdit(true)}><Plus size={17}/> Record expense</button>}>
    <Panel title="Operating expenses" aside={<div className="flex flex-wrap items-center gap-2.5"><Field label="From" type="date" value={range.from} onChange={event => setRange({...range,from:event.target.value})}/><Field label="To" type="date" value={range.to} onChange={event => setRange({...range,to:event.target.value})}/></div>}>
    <Data query={query}>{rows => <><p className="purchase-summary">Total <strong>{price(rows.reduce((sum,row) => sum+row.amount,0),store.currency)}</strong></p><Table rows={rows} columns={[['Date',row => day(row.date)],['Description','description'],['Category','category'],['Method','method'],['Amount',row => price(row.amount,store.currency)]]}/></>}</Data></Panel>
    {edit && <ModalForm title="Record operating expense" onClose={() => setEdit(false)} onSubmit={values => action(() => send('/admin/expenses',{...values,amount:paise(values.amount)}),'Expense recorded')}><Field label="Description" name="description" required/><Field label="Category" name="category" required/><div className="grid gap-3 sm:grid-cols-2"><Field label="Amount" name="amount" type="number" step=".01" min=".01" required/><Field label="Date" name="date" type="date" defaultValue={today()} required/><Field label="Method"><select name="method"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></select></Field></div></ModalForm>}
  </Page>;
}
export function Audit() {
  const query = useAdmin('audit','/admin/audit');
  return <Page title="Audit trail" description="Review recent staff actions and changes to financial and inventory records."><Panel title="Recent changes"><Data query={query}>{rows => <Table rows={rows} columns={[['Time',row => timestamp(row.createdAt)],['Actor',row => row.actor?.name || 'System'],['Action','action'],['Record','entity'],['Reference','target']]}/>}</Data></Panel></Page>;
}
