import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Receipt, Share2 } from 'lucide-react';
import { api,price,qty } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { BrandLogo, Dialog, Empty, Failure, Pager, Skeleton } from '../ui/index.jsx';

export const requestBillsPath=ticket=>'/catalog/requests/'+encodeURIComponent(ticket.code);
export const requestBillsHeaders=ticket=>ticket.access?{'X-Shopping-Access':ticket.access}:{};
export const readRequestBills=(ticket,signal)=>api(requestBillsPath(ticket)+'/documents',{signal,headers:requestBillsHeaders(ticket)});
const billPath=id=>'/customer/invoices/'+encodeURIComponent(id);
const date=value=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));

export function BillFile({path,name,ticket,share=false,primary=false,children}) {
  const [busy,setBusy]=useState(false);
  const Icon=share?Share2:Download;
  if(share&&!navigator.share)return null;
  const save=async()=>{
    if(busy)return;
    setBusy(true);
    try {
      const response=await fetch('/api/v1'+path,{credentials:'same-origin',headers:ticket?requestBillsHeaders(ticket):{}});
      if(!response.ok||!response.headers.get('Content-Type')?.includes('application/pdf')){
        const error=await response.json().catch(()=>null);
        throw new Error(error?.message||'The PDF is unavailable.');
      }
      const file=new File([await response.blob()],name+'.pdf',{type:'application/pdf'});
      if(share&&navigator.canShare?.({files:[file]})){
        try {await navigator.share({files:[file]});return;}
        catch(failure){if(failure.name==='AbortError')return;}
      }
      const url=URL.createObjectURL(file);
      const link=document.createElement('a');
      link.href=url;link.download=file.name;
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch(error){message(error.message,'error');}
    finally {setBusy(false);}
  };
  return <button type="button" disabled={busy} className={primary?'primary':'secondary'} onClick={()=>void save()}>
    <Icon size={16}/>{busy?'Preparing…':children||(share?'Share PDF':'Download PDF')}
  </button>;
}

function BillSummary({sale,onView,ticket}) {
  const path=ticket?requestBillsPath(ticket)+'/invoice.pdf':billPath(sale._id)+'/invoice.pdf';
  return <li className="grid gap-2.5 rounded-xl border border-line bg-card p-3">
    <div className="flex flex-wrap items-start justify-between gap-2"><div>
      <div className="flex items-center gap-2"><Receipt size={16}/><strong>{sale.number}</strong></div>
      <p className="text-sm text-muted">{date(sale.createdAt)} · {sale.count} {sale.count===1?'item':'items'}</p>
    </div><div className="text-end"><strong>{price(sale.total,sale.currency)}</strong><div className="text-xs text-muted">{sale.status}</div></div></div>
    <div className="flex flex-wrap gap-2"><button type="button" className="secondary" onClick={onView}><Eye size={16}/>View Bill</button>
      <BillFile {...{path,ticket}} name={sale.number}/>
    </div>
  </li>;
}

export function MyBills({customer,tickets,statuses,settings,onClose,onTicket}) {
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState(null);
  const verified=!!customer?.mobileVerified;
  const showHistory=!!customer&&(verified||settings.billHistory==='browser');
  const history=useQuery({queryKey:['customer','bills',customer?._id,page],
    queryFn:({signal})=>api('/customer/invoices?page='+page,{signal}),enabled:showHistory});
  const detail=useQuery({queryKey:['customer','bill',customer?._id,selected?.id],
    queryFn:({signal})=>api(billPath(selected.id),{signal}),enabled:showHistory&&!!selected?.id&&!selected?.ticket});
  const saved=new Set(history.data?.items.map(row=>row._id));
  const sale=selected?.invoice||detail.data;
  return <Dialog fixedHeader wide title={selected?'Bill details':'My Bills'} onClose={selected?()=>setSelected(null):onClose}>
    {selected ? (detail.isError&&!selected.ticket?<Failure query={detail}/>:!sale?<Skeleton count={1}/>:
      <div className="grid gap-3">
        <BrandLogo name={sale.store||settings.name} logo={settings.logo} variant="small"/>
        <div className="flex flex-wrap justify-between gap-2"><strong>{sale.number}</strong><span className="muted">{date(sale.createdAt)}</span></div>
        <ul className="divide-y divide-line rounded-xl border border-line">{sale.items.map((item,index)=><li key={index} className="flex flex-wrap justify-between gap-2 p-3">
          <div><strong>{item.name}{item.variant?' · '+item.variant:''}</strong>
            <p className="text-sm text-muted">{qty(item.quantity)} {item.unit} × {price(item.unitPrice,sale.currency)}
              {!!item.discount&&' · Discount '+price(item.discount,sale.currency)}</p></div>
          <strong>{price(item.total,sale.currency)}</strong>
        </li>)}</ul>
        <div className="flex flex-wrap justify-between gap-2"><span>{sale.status}{sale.refunded?' · '+price(sale.refunded,sale.currency)+' refunded':''}</span><strong>Total {price(sale.total,sale.currency)}</strong></div>
        <div className="dialog-actions"><BillFile primary path={(selected.ticket?requestBillsPath(selected.ticket):billPath(sale._id))+'/invoice.pdf'} name={sale.number} ticket={selected.ticket}/>
          <BillFile share path={(selected.ticket?requestBillsPath(selected.ticket):billPath(sale._id))+'/invoice.pdf'} name={sale.number} ticket={selected.ticket}/></div>
      </div>) : <>
      {showHistory&&!verified&&<p className="text-sm text-muted">Bills from orders you place while signed in are saved on this browser.</p>}
      {showHistory&&(history.isPending?<Skeleton count={1}/>:history.isError?<Failure query={history}/>:<>
        {history.data.items.length>0&&<ul className="grid gap-2">{history.data.items.map(row=><BillSummary key={row._id} sale={row} onView={()=>setSelected({id:row._id})}/>)}</ul>}
        <Pager page={page} pages={Math.ceil(history.data.total/15)} onPage={setPage}/>
      </>)}
      {(!customer||tickets.some(row=>row.owner==='guest'))&&<p className="text-sm text-muted">Guest bills stay in this tab until you refresh or close it.</p>}
      {tickets.length>0&&<ul className="grid gap-2">{[...tickets].reverse().map(ticket=>{
        const row=statuses.find(status=>status?.code===ticket.code);
        if(row?.invoice&&saved.has(row.invoice._id))return null;
        return row?.invoice?<BillSummary key={ticket.code} sale={row.invoice} ticket={ticket}
          onView={()=>setSelected({ticket,invoice:row.invoice})}/>:<li key={ticket.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
          <div><strong>Shopping summary</strong><p className="break-all text-sm text-muted">{ticket.code}{row?' · '+row.status:''}</p></div>
          <button type="button" className="secondary" onClick={()=>onTicket(ticket)}>Open pass</button>
        </li>;
      })}</ul>}
      {tickets.length===0&&(!showHistory||history.data?.total===0)&&<Empty title="No bills yet." description="Your completed purchases will appear here."/>}
    </>}
  </Dialog>;
}
