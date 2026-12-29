import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Download,ExternalLink,LoaderCircle,Plus,QrCode,Save,Settings,ShieldCheck,ShoppingBag } from 'lucide-react';
import { milli,paise,parameters,price,qty,send } from "../../services/api.js";
import { Field,useAction,useAdmin,Select } from "../../components/ui/index.jsx";
import { Data,FormSection,ModalForm,Page,Panel,PhotoInput,Table,day,timestamp,today } from "../../components/admin/shared.jsx";
import { StartupPreviewButton } from '../../components/common/startup-preview.jsx';
import { SettingSwitch } from './customer-shopping.jsx';
import { message } from '../../store/kiosk.js';

const portalLinks=[
  {key:'customer',label:'Customer website',Icon:ShoppingBag,url:'https://surya-store.pages.dev/'},
  {key:'admin',label:'Admin portal',Icon:ShieldCheck,url:'https://surya-store.pages.dev/admin/'},
];

export function SettingsPage() {
  const query = useAdmin('settings','/admin/settings');
  return <Page title="Store settings" actions={<Link className="secondary" to="/admin/settings/customer-experience"><Settings size={17}/>Customer Experience</Link>}>
    <AccessCodes/>
    <Data query={query} loading="form">{row => <StoreForm key={row.updatedAt} row={row}/>}</Data>
  </Page>;
}
function AccessCodes() {
  const [codes,setCodes]=useState(null);
  const [busy,setBusy]=useState(false);
  async function generate() {
    setBusy(true);
    try {
      const {default:QRCode}=await import('qrcode');
      const style={width:400,margin:4,errorCorrectionLevel:'Q',color:{dark:'#292139',light:'#FFFFFF'}};
      setCodes(await Promise.all(portalLinks.map(async portal=>({...portal,image:await QRCode.toDataURL(portal.url,style)}))));
      message('Website QR codes generated.');
    } catch(error) {message(error.message,'error');}
    finally {setBusy(false);}
  }
  return <Panel title="Website QR codes" aside={<button className="primary" type="button" disabled={busy} onClick={generate}>
    {busy?<LoaderCircle size={17} className="motion-safe:animate-spin"/>:<QrCode size={17}/>}{busy?'Generating…':'Generate QR codes'}
  </button>}>
    {codes?<div className="grid gap-3 sm:grid-cols-2">{codes.map(({key,label,Icon,url,image})=>{
      return <section key={key} aria-label={label} className={'grid min-w-0 justify-items-center gap-3 rounded-2xl border border-line p-4 '+(key==='admin'?'bg-tint':'bg-soft')}>
        <h3 className="flex items-center gap-2 font-semibold"><Icon size={18}/>{label}</h3>
        <div className="rounded-xl bg-white p-1.5 shadow-sm">
          <img className="aspect-square w-40 sm:w-44" src={image} alt={label+' QR code'} width="176" height="176"/>
        </div>
        <a className="break-all text-center text-sm text-[var(--accent-text)] hover:underline" href={url} target="_blank" rel="noopener noreferrer">{url}</a>
        <a className="secondary px-3" href={image} download={'surya-'+key+'-qr.png'}><Download size={16}/>Download {key==='admin'?'admin':'customer'} QR</a>
      </section>;
    })}</div>:<p className="text-sm text-muted">Generate separate scannable links for the customer website and admin portal.</p>}
  </Panel>;
}
function StoreForm({ row }) {
  const [images,setImages] = useState(row.logo ? [row.logo] : []);
  const [name,setName] = useState(row.name);
  const [unitPricing,setUnitPricing] = useState({
    multiUnitSelling: row.unitPricing?.multiUnitSelling ?? true,
    autoPackConversion: row.unitPricing?.autoPackConversion ?? true,
    autoQuantityOffers: row.unitPricing?.autoQuantityOffers ?? true,
    showPackSavings: row.unitPricing?.showPackSavings ?? true,
    showOfferSuggestions: row.unitPricing?.showOfferSuggestions ?? true,
    customerUnitSelection: row.unitPricing?.customerUnitSelection ?? true,
  });
  const action = useAction();
  const [busy,setBusy] = useState(false);
  return <form className="grid gap-4" onSubmit={async event => {
    event.preventDefault();setBusy(true);
    const { stock,expiry,supplier,daily,...values } = Object.fromEntries(new FormData(event.currentTarget));
    try {await action(() => send('/admin/settings',{
      ...values,logo:images[0] || '',taxEnabled:values.taxEnabled === 'on',kioskMinutes:row.kioskMinutes,locale:row.locale,theme:row.theme,lowStockDefault:milli(values.lowStockDefault),
      expiryDays:Number(values.expiryDays),reorderMultiplier:Number(values.reorderMultiplier),alerts:{ stock:!!stock,expiry:!!expiry,supplier:!!supplier,daily:!!daily },
      unitPricing,
    },'PUT'),'Store settings saved');} catch { /* Error is shown by the action. */ }
    finally {setBusy(false);}
  }}>
    <div className="admin-settings-panel grid min-w-0 gap-4 xl:grid-cols-2">
    <Panel title="Shop identity" aside={<StartupPreviewButton settings={{...row,branding:{...row.branding,storeName:name,storeLogo:images[0]||''}}}/>}><div className="grid gap-4"><Field placeholder="Surya General Store" label="Shop name" name="name" required value={name} onChange={event=>setName(event.target.value)}/><Field label="Address"><textarea placeholder="12 Market Road, Lucknow, 226001" name="address" defaultValue={row.address}/></Field><Field placeholder="9876543210" label="Phone" name="phone" defaultValue={row.phone}/><PhotoInput images={images} onChange={setImages}/></div></Panel>
    <Panel title="Billing and tax"><div className="grid gap-3"><Field label="Currency"><Select name="currency" defaultValue={row.currency}>{['INR','USD','EUR','GBP'].map(key => <option key={key}>{key}</option>)}</Select></Field><SettingSwitch label="Enable GST calculation" name="taxEnabled" defaultChecked={row.taxEnabled}/><Field placeholder="09ABCDE1234F1Z5" label="GSTIN / Tax ID" name="taxId" defaultValue={row.taxId}/><Field placeholder="SGS" label="Invoice prefix" name="invoicePrefix" required defaultValue={row.invoicePrefix}/><Field placeholder="Thank you for shopping with us!" label="Invoice footer" name="invoiceFooter" defaultValue={row.invoiceFooter}/></div></Panel>
    <Panel title="Inventory and alerts"><div className="grid gap-3"><Field placeholder="5" label="Default low-stock threshold" type="number" name="lowStockDefault" min="0" step=".001" required defaultValue={qty(row.lowStockDefault)}/><Field placeholder="30" label="Warn before expiry (days)" type="number" name="expiryDays" min="0" max="365" required defaultValue={row.expiryDays}/><Field placeholder="2" label="Reorder target × threshold" type="number" name="reorderMultiplier" min="1" max="10" required defaultValue={row.reorderMultiplier}/><div className="divide-y divide-line">{[['stock','Stock alerts'],['expiry','Expiry alerts'],['supplier','Supplier reminders'],['daily','Daily summaries']].map(([key,label]) => <SettingSwitch key={key} {...{label}} name={key} defaultChecked={row.alerts[key]}/>)}</div></div></Panel>
    <Panel title="Multi-unit selling &amp; pricing defaults"><div className="divide-y divide-line">
      {[
        ['multiUnitSelling','Enable multi-unit selling','Allow configured pack units such as Mala, Box, or Strip across store and POS.'],
        ['autoPackConversion','Enable automatic pack conversion','Automatically apply pack pricing to equivalent loose piece quantities when enabled on a product.'],
        ['autoQuantityOffers','Enable automatic quantity offers','Apply repeatable bundle and tiered quantity discounts automatically.'],
        ['showPackSavings','Show pack savings to customers','Display customer savings and strike-through comparisons on pack units.'],
        ['showOfferSuggestions','Show quantity offer suggestions','Display stock-verified offer hints such as Buy 2 for ₹16 or Buy full pack.'],
        ['customerUnitSelection','Enable customer selling-unit selection','Allow shoppers to choose selling units on product cards and detail views.'],
      ].map(([key,label,description])=><SettingSwitch key={key} label={label} description={description} checked={unitPricing[key]} onChange={checked=>setUnitPricing(prev=>({...prev,[key]:checked}))}/>)}
    </div></Panel>
    </div>
    <FormSection title="Backup and restore"><p className="muted">Back up the database and uploaded photos together from the server using a restricted account.</p><a className="text-button w-fit" href="https://www.mongodb.com/docs/database-tools/mongodump/" target="_blank" rel="noreferrer">MongoDB backup reference <ExternalLink size={15}/></a></FormSection>
    <div className="flex flex-wrap items-center gap-2.5"><button className="primary" disabled={busy}><Save size={17}/> {busy?'Saving…':'Save settings'}</button></div>
  </form>;
}
export function Expenses({ store }) {
  const action = useAction();
  const [range,setRange] = useState({from:'',to:''});
  const [edit,setEdit] = useState(false);
  const query = useAdmin('expenses','/admin/expenses?' + parameters(range));
  return <Page title="Expenses" description="Record operating costs and include them in profit and loss." actions={<button className="primary" onClick={() => setEdit(true)}><Plus size={17}/> Record expense</button>}>
    <Panel title="Operating expenses" aside={<div className="flex flex-wrap items-center gap-2.5"><Field hint="1 Dec 2026" label="From" type="date" value={range.from} onChange={event => setRange({...range,from:event.target.value})}/><Field hint="10 Dec 2026" label="To" type="date" value={range.to} onChange={event => setRange({...range,to:event.target.value})}/></div>}>
    <Data query={query} loading="expenses">{rows => <><p className="purchase-summary">Total <strong>{price(rows.reduce((sum,row) => sum+row.amount,0),store.currency)}</strong></p><Table rows={rows} columns={[['Date',row => day(row.date)],['Description','description'],['Category','category'],['Method','method'],['Amount',row => price(row.amount,store.currency)]]}/></>}</Data></Panel>
    {edit && <ModalForm fullscreenMobile subtitle="Operating expense entry" title="Record operating expense" onClose={() => setEdit(false)} onSubmit={values => action(() => send('/admin/expenses',{...values,amount:paise(values.amount)}),'Expense recorded')}><Field placeholder="Monthly shop rent" label="Description" name="description" required/><Field placeholder="Rent" label="Category" name="category" required/><div className="grid gap-3 sm:grid-cols-2"><Field placeholder="2500.00" label="Amount" name="amount" type="number" step=".01" min=".01" required/><Field hint="10 Dec 2026" label="Date" name="date" type="date" defaultValue={today()} required/><Field label="Method"><Select name="method"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></Select></Field></div></ModalForm>}
  </Page>;
}
export function Audit() {
  const query = useAdmin('audit','/admin/audit');
  return <Page title="Audit trail" description="Review recent staff actions and changes to financial and inventory records."><Panel title="Recent changes"><Data query={query} loading="audit">{rows => <Table rows={rows} columns={[['Time',row => timestamp(row.createdAt)],['Actor',row => row.actor?.name || 'System'],['Action','action'],['Record','entity'],['Reference','target']]}/>}</Data></Panel></Page>;
}
