import { maskedMobile,requestLabels } from '../../../Shared/shopping.mjs';
import { useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { Eye,ScanLine,Receipt } from 'lucide-react';
import { parameters,price,qty,send } from '../../services/api.js';
import { Dialog,Field,Pager,useAction,useAdmin,Select } from '../../components/ui/index.jsx';
import { Data,Page,Panel,Table,status,timestamp,useCompactAdmin } from '../../components/admin/shared.jsx';

const active=['pending','retrieved','processing'];
const states=[...active,'completed','cancelled','expired'];
export function RequestsPage({store}) {
  const [param,setParam]=useSearchParams();
  const reference=param.get('reference');
  const [q,setQ]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(1);
  const [opened,open]=useState(''),[confirm,setConfirm]=useState(false);
  const query=useAdmin('requests','/admin/requests/history?'+parameters({q,status:filter,page,limit:25}));
  const linked=useAdmin('requests','/admin/requests/history?'+parameters({q:reference,limit:1}),!!reference);
  const selected=opened||param.get('request')||linked.data?.items.find(row=>row.code===reference)?._id||'';
  const detail=useAdmin('requests','/admin/requests/item/'+selected,!!selected);
  const action=useAction();
  const format=(value,currency=store.currency)=>value===undefined?'—':price(value,currency);
  const pos=code=>'/admin/pos?reference='+encodeURIComponent(code);
  const qrEnabled=store.experience.mode==='shopping'&&store.experience.shoppingBag&&store.experience.qrCheckout;
  const compact = useCompactAdmin();
  return <Page title="Shopping requests" actions={<><Link className="secondary" to="/admin/pos"><Receipt size={17}/>Open POS</Link>{qrEnabled&&<Link className="secondary" to="/admin/pos?tool=pass-barcode"><ScanLine size={17}/>Scan pass barcode</Link>}</>}>
    <Panel title="Request history" aside={<div className="flex flex-wrap items-end gap-2"><Field placeholder="Priya Sharma or 9876543210" label="Reference, name or mobile" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}} maxLength={120}/>
      <Field label="Status"><Select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}><option value="">All statuses</option>{states.map(state=><option key={state} value={state}>{requestLabels[state]}</option>)}</Select></Field></div>}>
      {reference&&(linked.isError||(linked.isSuccess&&!selected))&&<p className="form-error" role="alert">The linked request could not be found. <button className="text-button" onClick={()=>setParam({})}>Dismiss</button></p>}
      <Data query={query} loading="request-cards">{data=><>{data.items.length?<ul className="admin-card-list md:grid-cols-2">
        {data.items.map(row=><li className="admin-record" key={row._id}>
          <div className="admin-record-summary"><strong>{row.contact?.name||'Guest'}</strong><strong>{format(row.estimatedTotal,row.currency)}</strong>
            <small>{row.items.length} {row.items.length===1?'product':'products'}{row.contact?.mobile?' · '+maskedMobile(row.contact.mobile):''}</small>
            {status(requestLabels[row.status])}<small>{timestamp(row.createdAt)}</small>
          </div>
          <div className="admin-record-actions"><button className="secondary" onClick={()=>{open(row._id);setConfirm(false);}}><Eye size={16}/>View request</button>
            {active.includes(row.status)&&<Link className="primary" to={pos(row.code)}><Receipt size={16}/>Open in POS</Link>}
          </div>
        </li>)}
      </ul>:<p className="muted">No matching requests</p>}<Pager page={page} pages={Math.ceil(data.total/25)} onPage={setPage}/></>}</Data>
    </Panel>
    {selected&&<Dialog title="Shopping request details" wide fixedHeader fullscreenMobile={compact} className={compact?'admin-sheet':''} onClose={()=>{open('');setConfirm(false);setParam({});}}>
      <Data query={detail} loading="receipt">{row=><div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-mono">{row.code}</strong>{status(requestLabels[row.status])}</div>
        <p className="text-sm"><strong>{row.contact?.name||'Guest'}</strong>{row.contact?.mobile&&<span className="ml-2 text-muted">{row.contact.mobile}</span>}</p>
        <Table rows={row.items} columns={[
          ['Product',item=>(
            <div className="flex items-center gap-2 min-w-0">
              {item.variantImage && <img src={item.variantImage} alt="" className="size-9 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5"/>}
              <div className="min-w-0">
                <strong className="block truncate">{item.name}</strong>
                {(item.variantName||item.variant) && (
                  <small className="block text-xs font-semibold text-accent-text">
                    {item.variantName || item.variant}{item.variantSku ? ` · ${item.variantSku}` : ''}
                  </small>
                )}
              </div>
            </div>
          )],
          ['Quantity',item=>qty(item.quantity)],['Quoted price',item=>format(item.quotedUnit,row.currency)],['Quoted total',item=>format(item.quotedTotal,row.currency)]]}/>
        <dl className="grid gap-1 rounded-xl bg-soft p-3 text-sm">
          {[['Created',row.createdAt],['Retrieved',row.retrievedAt],['Processing',row.processedAt],['Completed',row.completedAt],['Cancelled',row.cancelledAt],['Expiry',row.expiresAt]]
            .filter(([,value])=>value).map(([label,value])=><div className="flex justify-between gap-4" key={label}><dt>{label}</dt><dd>{timestamp(value)}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2">
          {active.includes(row.status)&&<><Link className="primary" to={pos(row.code)}><Receipt size={16}/>Open in POS</Link><button className="secondary danger" onClick={()=>setConfirm(true)}>Cancel request</button></>}
          {row.sale&&<a className="primary" href={'/api/v1/admin/sales/'+row.sale+'/invoice.pdf'}>View completed invoice</a>}
        </div>
        {confirm&&active.includes(row.status)&&<div className="grid gap-2 rounded-xl border border-line p-3">
          <p>Cancel this shopping request?</p><div className="flex gap-2"><button className="secondary" onClick={()=>setConfirm(false)}>Keep request</button>
          <button className="primary" onClick={()=>action(()=>send('/admin/requests/'+row._id+'/cancel'),'Request cancelled').then(()=>setConfirm(false)).catch(()=>{})}>Confirm cancellation</button></div>
        </div>}
      </div>}</Data>
    </Dialog>}
  </Page>;
}

