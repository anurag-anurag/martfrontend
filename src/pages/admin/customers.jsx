import { useEffect,useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { Archive,ArchiveRestore,ChevronDown,ChevronRight,Download,Eye,Pencil,Plus,Receipt as ReceiptIcon,Search,UserRound,Wallet } from 'lucide-react';
import { internationalMobile } from '../../../Shared/whatsapp.mjs';
import { api,paise,parameters,price,qty,send } from '../../services/api.js';
import { Dialog,Field,Pager,useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data,FormSection,ModalForm,Page,Panel,Table,timestamp,useCompactAdmin } from '../../components/admin/shared.jsx';
import { Receipt,allowedMethods } from './pos.jsx';
import { invoicePdfPath } from '../../components/admin/invoice-sharing.jsx';
import { ApproveMobile } from '../../components/admin/customer-verification.jsx';

const sources={website:'Website','in-store':'In store',guest:'Guest',legacy:'Legacy / unknown'};
const directorySize=24;
const historySize=15;

export function Customers({store,user}) {
  const [params,setParams]=useSearchParams();
  const [search,setSearch]=useState('');
  const [term,setTerm]=useState('');
  const [status,setStatus]=useState('active');
  const [source,setSource]=useState('');
  const [page,setPage]=useState(1);
  const [verification,setVerification]=useState(false);
  const adding=params.get('action')==='add';
  const compact=useCompactAdmin();
  const manages=['Owner','Admin'].includes(user.role);
  const directory=useAdmin('customers','/admin/customers?'+parameters({q:term,status,source,page,limit:directorySize}));
  const id=params.get('customer');
  const detail=useAdmin('customer-detail','/admin/customers/'+id,!!id);
  const open=customerId=>setParams(customerId?{customer:customerId}:{});
  useEffect(()=>{
    const timer=setTimeout(()=>{setTerm(search.trim());setPage(1);},180);
    return ()=>clearTimeout(timer);
  },[search]);
  useEffect(()=>{
    if(directory.data&&page>Math.max(1,Math.ceil(directory.data.total/directorySize)))setPage(Math.max(1,Math.ceil(directory.data.total/directorySize)));
  },[directory.data,page]);

  return <Page title="Customers" actions={<>
    {manages&&<button type="button" className="secondary" onClick={()=>setVerification(true)}>Verify mobile</button>}
    <button type="button" className="primary" onClick={()=>setParams({action:'add'})}><Plus size={18}/>Add customer</button>
  </>}>
    <Panel title="Customer directory" aside={directory.data&&<span className="text-sm text-muted" role="status">{directory.data.total} {directory.data.total===1?'customer':'customers'}</span>}>
      <div className="admin-management-filters mb-3">
        <label className="search small-search"><Search size={17}/><input aria-label="Search customers" value={search} maxLength={120}
          onChange={event=>setSearch(event.target.value)} placeholder="Name, mobile or email"/></label>
        <div className="admin-filter-fields customer-filters">
          <select aria-label="Customer status" value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}}>
            <option value="active">Active customers</option><option value="archived">Archived customers</option><option value="all">All statuses</option>
          </select>
          <select aria-label="Customer source" value={source} onChange={event=>{setSource(event.target.value);setPage(1);}}>
            <option value="">All sources</option>{Object.entries(sources).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      <Data query={directory}>{data=><>
        {compact&&data.items.length?<ul className="admin-card-list admin-product-cards">
          {data.items.map(row=><li className="admin-record" key={row._id}><button type="button" className="admin-directory-row" onClick={()=>open(row._id)}>
            <span className="admin-action-icon"><UserRound size={18}/></span><span className="min-w-0">
              <strong>{row.name}</strong><small>{row.phone||row.email}</small><small>{sources[row.source]}{row.status==='archived'?' · Archived':''} · {row.purchaseCount} {row.purchaseCount===1?'purchase':'purchases'}</small>
            </span><ChevronRight size={17}/></button></li>)}
        </ul>:<Table rows={data.items} empty="No customers found" columns={[
          ['Name','name'],['Mobile number','phone'],['Email','email'],['Source',row=>sources[row.source]],['Status','status'],
          ['',row=><button type="button" className="secondary" onClick={()=>open(row._id)}><Eye size={16}/>View customer</button>],
        ]}/>}
        <Pager page={page} pages={Math.ceil(data.total/directorySize)} onPage={setPage}/>
      </>}</Data>
    </Panel>
    {adding&&<CustomerForm manages={manages} onClose={()=>open('')} onSaved={row=>open(row._id)} onPick={row=>open(row._id)}/>}
    {verification&&<ApproveMobile onClose={()=>setVerification(false)}/>}
    {id&&!adding&&<Dialog title={detail.data?.name||'Customer details'} wide fixedHeader className="admin-sheet" onClose={()=>open('')}>
      <Data query={detail}>{customer=><CustomerWorkspace key={id} {...{customer,store,manages}} onPick={row=>open(row._id)}/>}</Data>
    </Dialog>}
  </Page>;
}

function CustomerForm({customer,manages,onClose,onSaved,onPick}) {
  const [matches,setMatches]=useState([]);
  const action=useAction();
  async function save(values) {
    setMatches([]);
    const body={...values};
    if(customer&&values.email===(customer.email||''))delete body.email;
    if(customer&&values.phone===(customer.phone||''))delete body.phone;
    else if(values.phone){
      const phone=internationalMobile(values.phone);
      if(!phone)throw new Error('Enter a valid mobile number with its country code.');
      body.phone=phone;
    }
    try{
      const route='/admin/customers'+(customer?'/'+customer._id:'');
      const row=await action(()=>send(route,body,customer?'PATCH':'POST'),customer?'Customer updated':'Customer added');
      onSaved?.(row);
    } catch(error){
      if(error.status===409){
        const queries=[body.phone,body.email].filter(Boolean);
        const results=await Promise.allSettled(queries.map(q=>api('/admin/customers?'+parameters({q,status:'all',limit:12}))));
        const candidates=results.flatMap(result=>result.status==='fulfilled'?result.value.items:[]);
        setMatches([...new Map(candidates.filter(row=>row._id!==customer?._id).map(row=>[row._id,row])).values()]);
      }
      throw error;
    }
  }
  return <ModalForm compact title={customer?'Edit customer':'Add customer'} button="Save customer" onClose={onClose} onSubmit={save}>
    <Field name="name" label="Customer name" required autoComplete="name" maxLength={120} defaultValue={customer?.name}/>
    <Field name="phone" label="Mobile number" required={!customer} readOnly={customer?.mobileVerified} type="tel" autoComplete="tel" maxLength={45} defaultValue={customer?.phone}/>
    <FormSection title="Additional details" expanded={!!customer}>
      <Field name="email" label="Email (optional)" type="email" maxLength={254} autoComplete="email" defaultValue={customer?.email}/>
      {customer?.registered&&<p className="muted">This is the contact email. The website sign-in email is managed separately.</p>}
      {manages&&<>
        <Field label="Address (optional)"><textarea name="address" maxLength={500} defaultValue={customer?.address}/></Field>
        <Field label="Internal notes (optional)"><textarea name="notes" maxLength={2000} defaultValue={customer?.notes}/></Field>
      </>}
    </FormSection>
    {matches.length>0&&<section className="admin-record grid gap-2" aria-label="Matching customer records">
      <p className="text-sm font-semibold">Open an existing customer</p>
      {matches.map(row=><button key={row._id} type="button" className="text-button customer-conflict" onClick={()=>{onClose();onPick(row);}}>
        {row.name} {row.phone||row.email}{row.status==='archived'?' (Archived)':''}<ChevronRight size={16}/>
      </button>)}
    </section>}
  </ModalForm>;
}

function CustomerWorkspace({customer,store,manages,onPick}) {
  const [page,setPage]=useState(1);
  const [receipt,setReceipt]=useState('');
  const [editor,setEditor]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [verification,setVerification]=useState(false);
  const ledger=useAdmin('ledger','/admin/customers/'+customer._id+'/ledger?'+parameters({page,limit:historySize}));
  const action=useAction();
  const archived=customer.status==='archived';
  async function collect(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    try {
      await action(()=>send('/admin/customers/'+customer._id+'/collect',{
        amount:paise(values.get('amount')),method:values.get('method'),reference:values.get('reference'),
      }),'Credit collection recorded');
      form.reset();
    } catch { /* The shared action displays the error. */ }
  }
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="grid min-w-0 gap-1 text-sm text-muted">
        <div className="flex flex-wrap gap-2"><span className="status">{sources[customer.source]}</span>
          {customer.registered&&<span className="status">Registered account</span>}
          {archived&&<span className="status archived">Archived</span>}</div>
        {customer.phone&&<span>{customer.phone}{customer.mobileVerified?' · verified':''}</span>}{customer.email&&<span>{customer.email}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {manages&&!archived&&!customer.mobileVerified&&<button type="button" className="secondary" onClick={()=>setVerification(true)}>Link verified mobile</button>}
        {!archived&&<Link className="primary" to={'/admin/pos?customer='+encodeURIComponent(customer._id)}><ReceiptIcon size={17}/>Add purchase</Link>}
        {manages&&!archived&&<button type="button" className="secondary" onClick={()=>setEditor(true)}><Pencil size={16}/>Edit</button>}
        {manages&&<button type="button" className="secondary" onClick={()=>setConfirm(true)}>{archived?<ArchiveRestore size={16}/>:<Archive size={16}/>}
          {archived?'Restore':'Archive'}</button>}
      </div>
    </div>
    {verification&&<ApproveMobile customer={customer} onClose={()=>setVerification(false)}/>}
    {manages&&(customer.address||customer.notes)&&<FormSection title="Address and internal notes">
      {customer.address&&<div><h3 className="text-sm">Address</h3><p className="whitespace-pre-wrap text-sm">{customer.address}</p></div>}
      {customer.notes&&<div><h3 className="text-sm">Internal notes</h3><p className="whitespace-pre-wrap text-sm">{customer.notes}</p></div>}
    </FormSection>}
    <Data query={ledger}>{data=>{
      const stats=data.statistics;
      const creditSales=new Set(data.payments.filter(row=>row.type==='sale'&&row.method==='credit').map(row=>row.sale));
      return <>
        <dl className="admin-overview-metrics">
          <div className="admin-overview-metric"><dt>Purchases</dt><dd>{stats.purchaseCount}</dd></div>
          <div className="admin-overview-metric"><dt>Net spent after refunds</dt><dd>
            {stats.currencies.length?stats.currencies.map(row=><span className="block" key={row.currency}>{price(row.net,row.currency)}</span>):price(0,store.currency)}
          </dd></div>
          <div className="admin-overview-metric"><dt>Latest purchase</dt><dd>{timestamp(stats.latestPurchase)}</dd></div>
          <div className="admin-overview-metric"><dt>Credit balance</dt><dd>{price(data.balance,store.currency)}</dd></div>
        </dl>
        {!!data.balance&&<FormSection title="Collect credit">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={collect}>
            <Field label="Amount collected" name="amount" type="number" min=".01" max={data.balance/100} step=".01" required/>
            <Field label="Payment method"><select name="method">{allowedMethods()}</select></Field>
            <Field label="Reference" name="reference"/>
            <button className="primary form-end"><Wallet size={17}/>Record collection</button>
          </form>
        </FormSection>}
        <section className="grid gap-2">
          <h3>Purchase history and bills</h3>
          {data.sales.length?<ul className="admin-card-list">{data.sales.map(row=><li className="admin-record" key={row._id}>
            <div className="admin-record-summary"><strong>{row.number}</strong><strong>{price(row.total,row.invoice?.currency||store.currency)}</strong>
              <small>{timestamp(row.createdAt)}</small><small>{row.items.length} {row.items.length===1?'line item':'line items'}</small>
              {row.refunds.length>0&&<span className="status w-fit">Return recorded</span>}
              {creditSales.has(row._id)&&<span className="status w-fit">Customer credit recorded</span>}
            </div>
            <details className="admin-record-details"><summary>Purchase details<ChevronDown size={15}/></summary>
              {row.requestCode&&<p className="muted">Shopping request {row.requestCode}</p>}
              <Table rows={row.items} columns={[
                ['Product','name'],['Quantity',item=>qty(item.quantity)],
                ['Unit price',item=>price(item.sellingPrice??item.unitPrice,row.invoice?.currency||store.currency)],
                ['Total',item=>price(item.net+item.tax,row.invoice?.currency||store.currency)],
              ]}/>
              <div className="admin-record-actions"><button className="secondary" onClick={()=>setReceipt(row._id)}><Eye size={16}/>View invoice</button>
                <a className="secondary" href={invoicePdfPath(row._id)}><Download size={16}/>Download PDF</a>
                <Link className="text-button" to={'/admin/sales?invoice='+encodeURIComponent(row.number)}>Open sale</Link></div>
            </details>
          </li>)}</ul>:<p className="muted">No purchases yet</p>}
          <Pager page={page} pages={Math.ceil(data.total/historySize)} onPage={setPage}/>
        </section>
        <FormSection title="Credit ledger"><Table rows={data.payments} columns={[
          ['Date',row=>timestamp(row.createdAt)],['Entry','type'],['Method','method'],['Amount',row=>price(row.amount,store.currency)],
        ]}/></FormSection>
      </>;
    }}</Data>
    {receipt&&<Receipt id={receipt} onClose={()=>setReceipt('')}/>}
    {editor&&<CustomerForm customer={customer} manages={manages} onClose={()=>setEditor(false)} onPick={onPick}/>}
    {confirm&&<ModalForm compact title={archived?'Restore customer':'Archive customer'} button={archived?'Restore customer':'Archive customer'}
      onClose={()=>setConfirm(false)} onSubmit={()=>action(()=>send('/admin/customers/'+customer._id+'/status',{status:archived?'active':'archived'},'PATCH'),archived?'Customer restored':'Customer archived')}>
      <p>{archived?'Restore':'Archive'} <strong>{customer.name}</strong>?</p>
      <p className="muted">{archived?'This customer will appear in active POS selection again.':'This removes the customer from active POS selection. Purchases, invoices and website sign-in are preserved.'}</p>
    </ModalForm>}
  </div>;
}
