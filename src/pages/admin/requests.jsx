import { requestLabels } from '../../../Shared/shopping.mjs';
import { useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { parameters,price,qty,send } from '../../services/api.js';
import { Dialog,Field,Pager,useAction,useAdmin } from '../../components/ui/index.jsx';
import { Data,Page,Panel,Table,status,timestamp } from '../../components/admin/shared.jsx';

const active=['pending','retrieved','processing'];
const states=[...active,'completed','cancelled','expired'];
export function RequestsPage({store}) {
  const [param,setParam]=useSearchParams();
  const [q,setQ]=useState(param.get('reference')||''),[filter,setFilter]=useState(''),[page,setPage]=useState(1);
  const [selected,setSelected]=useState(param.get('request')||''),[confirm,setConfirm]=useState(false);
  const query=useAdmin('requests','/admin/requests/history?'+parameters({q,status:filter,page,limit:25}));
  const detail=useAdmin('requests','/admin/requests/item/'+selected,!!selected);
  const action=useAction();
  const format=(value,currency=store.currency)=>value===undefined?'—':price(value,currency);
  const pos=code=>'/admin/pos?reference='+encodeURIComponent(code);
  return <Page title="Shopping requests" description="Find counter requests, review their status and open active requests in POS." actions={<Link className="secondary" to="/admin/pos">Open POS</Link>}>
    <Panel title="Request history" aside={<div className="flex flex-wrap items-end gap-2"><Field label="Reference, name or mobile" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}} maxLength={120}/>
      <Field label="Status"><select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}><option value="">All statuses</option>{states.map(state=><option key={state} value={state}>{requestLabels[state]}</option>)}</select></Field></div>}>
      <Data query={query}>{data=><><Table rows={data.items} columns={[
        ['Reference','code'],['Customer',row=>row.contact?.name||'Guest'],['Products',row=>row.items.length],['Estimate',row=>format(row.estimatedTotal,row.currency)],
        ['Created',row=>timestamp(row.createdAt)],['Expiry',row=>timestamp(row.expiresAt)],['Status',row=>status(requestLabels[row.status])],['Assigned staff',row=>row.assignedTo?.name||'—'],
        ['',row=><button className="secondary" onClick={()=>{setSelected(row._id);setConfirm(false);}}>View request</button>],
      ]}/><Pager page={page} pages={Math.ceil(data.total/25)} onPage={setPage}/></>}</Data>
    </Panel>
    {selected&&<Dialog title="Shopping request details" wide onClose={()=>{setSelected('');setConfirm(false);setParam({});}}>
      <Data query={detail}>{row=><div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-mono">{row.code}</strong>{status(requestLabels[row.status])}</div>
        <p className="text-sm"><strong>{row.contact?.name||'Guest'}</strong>{row.contact?.mobile&&<span className="ml-2 text-muted">{row.contact.mobile}</span>}</p>
        <Table rows={row.items} columns={[[ 'Product','name'],['Quantity',item=>qty(item.quantity)],['Quoted price',item=>format(item.quotedUnit,row.currency)],['Quoted total',item=>format(item.quotedTotal,row.currency)]]}/>
        <dl className="grid gap-1 rounded-xl bg-soft p-3 text-sm">
          {[['Created',row.createdAt],['Retrieved',row.retrievedAt],['Processing',row.processedAt],['Completed',row.completedAt],['Cancelled',row.cancelledAt],['Expiry',row.expiresAt]]
            .filter(([,value])=>value).map(([label,value])=><div className="flex justify-between gap-4" key={label}><dt>{label}</dt><dd>{timestamp(value)}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2">
          {active.includes(row.status)&&<><Link className="primary" to={pos(row.code)}>Open in POS</Link><button className="secondary danger" onClick={()=>setConfirm(true)}>Cancel request</button></>}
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
