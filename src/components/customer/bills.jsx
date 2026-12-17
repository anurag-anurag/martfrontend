import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Receipt, Share2 } from 'lucide-react';
import { requestLabels } from '../../../Shared/shopping.mjs';
import { api,price,qty } from '../../services/api.js';
import { apiUrl, isCapacitorApp, nativeRequestHeaders } from '../../services/runtime.js';
import { saveAndSharePdfNative } from '../../services/native-app.js';
import { message } from '../../store/kiosk.js';
import { BrandLogo, Dialog, Empty, Failure, Pager, Skeleton } from '../ui/index.jsx';

export const requestBillsPath=ticket=>'/catalog/requests/'+encodeURIComponent(ticket.code);
export const requestBillsHeaders=ticket=>ticket.access?{'X-Shopping-Access':ticket.access}:{};
export const readRequestBills=(ticket,signal)=>api(requestBillsPath(ticket)+'/documents',{signal,headers:requestBillsHeaders(ticket)});
const billPath=id=>'/customer/invoices/'+encodeURIComponent(id);
const date=value=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));

function billStatusClass(status = '') {
  if (status === 'Paid' || status === 'Paid (Updated)') return 'bill-status bill-status-paid';
  if (status === 'Credit recorded' || status === 'Credit recorded (Updated)' || status === 'Partially refunded') return 'bill-status bill-status-warn';
  if (status === 'Refunded' || status === 'Updated · Cancelled') return 'bill-status bill-status-refund';
  return 'bill-status';
}

function removedQtyLabel(entry) {
  if (entry.sellUnit && entry.sellUnitName && entry.conversion && entry.conversion !== 1000) {
    return `${qty(entry.removedSellQuantity ?? entry.removedQuantity)} ${entry.sellUnitName}`;
  }
  return `${qty(entry.removedQuantity)} ${entry.unit || ''}`.trim();
}

export function BillFile({path,name,ticket,share=false,primary=false,compact=false,children}) {
  const [busy,setBusy]=useState(false);
  const Icon=share?Share2:Download;
  const nativeApp = isCapacitorApp();
  if(share&&!nativeApp&&!navigator.share)return null;
  const label=children||(share?'Share PDF':(nativeApp?'Save / Open PDF':'Download PDF'));
  const save=async()=>{
    if(busy)return;
    setBusy(true);
    try {
      const response=await fetch(apiUrl(path),{
        credentials: nativeApp ? 'omit' : 'same-origin',
        headers: {
          ...nativeRequestHeaders('customer'),
          ...(ticket?requestBillsHeaders(ticket):{}),
        },
      });
      if(!response.ok||!response.headers.get('Content-Type')?.includes('application/pdf')){
        const error=await response.json().catch(()=>null);
        throw new Error(error?.message||'The PDF is unavailable.');
      }
      const blob = await response.blob();
      if(nativeApp){
        await saveAndSharePdfNative({ blob, fileName: name + '.pdf', share });
        return;
      }
      const file=new File([blob],name+'.pdf',{type:'application/pdf'});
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
  return <button type="button" disabled={busy} aria-label={label} title={label}
    className={compact?'icon-button size-11 min-h-11 shrink-0 rounded-xl border border-line bg-soft text-accent hover:bg-tint':(primary?'primary':'secondary')}
    onClick={()=>void save()}>
    <Icon size={16}/>{!compact&&(busy?'Preparing…':label)}
  </button>;
}

function BillSummary({sale,onView,ticket}) {
  const version=sale.lastEditedAt?`?v=${encodeURIComponent(sale.lastEditedAt)}`:'';
  const path=(ticket?requestBillsPath(ticket)+'/invoice.pdf':billPath(sale._id)+'/invoice.pdf')+version;
  const removed=sale.removedItems||[];
  return <li className="grid min-w-0 gap-2.5 rounded-2xl border border-line bg-soft/45 p-3 transition-colors hover:border-accent/45 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-3.5">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-ink">
        <Receipt size={16} className="shrink-0 text-accent"/>
        <strong className="min-w-0 font-mono text-sm [overflow-wrap:anywhere] sm:text-base">{sale.number}</strong>
        {sale.edited&&<span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent">Updated</span>}
      </div>
      <p className="mt-0.5 text-xs text-muted sm:text-sm">{date(sale.createdAt)} · {sale.count} {sale.count===1?'item':'items'}</p>
      {sale.edited&&removed.length>0&&(
        <p className="mt-1 text-xs text-danger [overflow-wrap:anywhere]">
          {removed.map((entry,idx)=>`${idx?', ':''}${entry.newQuantity===0?'Removed':'Reduced'}: ${entry.name}${entry.variant?` (${entry.variant})`:''} · ${removedQtyLabel(entry)}`).join('')}
          {sale.adjustedTotal>0?` · Adjusted -${price(sale.adjustedTotal,sale.currency)}`:''}
        </p>
      )}
    </div>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[auto_auto]">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:grid sm:justify-items-end">
        <span className="flex items-baseline gap-1.5">
          {sale.edited&&sale.originalTotal>sale.total&&<del className="text-xs text-muted">{price(sale.originalTotal,sale.currency)}</del>}
          <strong className="text-base font-bold text-ink">{price(sale.total,sale.currency)}</strong>
        </span>
        <span className={billStatusClass(sale.status)}>{sale.status}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="View Bill" title="View Bill" className="icon-button size-11 min-h-11 shrink-0 rounded-xl border border-line bg-card text-ink hover:border-accent hover:text-accent" onClick={onView}><Eye size={16}/></button>
        <BillFile {...{path,ticket}} compact name={sale.number}/>
      </div>
    </div>
  </li>;
}

export function MyBills({customer,tickets,statuses,settings,onClose,onTicket}) {
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState(null);
  const showHistory=!!customer;
  const history=useQuery({queryKey:['customer','bills',customer?._id,page],
    queryFn:({signal})=>api('/customer/invoices?page='+page,{signal}),enabled:showHistory});
  const detail=useQuery({queryKey:['customer','bill',customer?._id,selected?.id],
    queryFn:({signal})=>api(billPath(selected.id),{signal}),enabled:showHistory&&!!selected?.id&&!selected?.ticket});
  const saved=new Set(history.data?.items.map(row=>row._id));
  const ticketRows=[...tickets].reverse().map(ticket=>({ticket,row:statuses.find(status=>status?.code===ticket.code)}));
  const summaries=ticketRows.filter(({row})=>!row?.invoice);
  const recentBills=ticketRows.filter(({row})=>row?.invoice&&!saved.has(row.invoice._id));
  const sale=selected?.invoice||detail.data;
  const itemsList=sale?.items||[];
  const totalDiscount=sale?.totalDiscount??itemsList.reduce((sum,item)=>sum+(item.discount||0),0);
  const mrpTotal=sale?.mrpTotal??itemsList.reduce((sum,item)=>sum+Math.max(item.total+(item.discount||0),Math.round((item.originalUnit||item.unitPrice)*Math.max(1,(item.sellQuantity??item.quantity)/1000))),0);
  return <Dialog key={selected ? "detail" : "history"} fullscreenMobile backLabel={selected ? 'Back to bills' : 'Back'} fixedHeader wide title={selected?'Bill details':'My Bills'} onClose={selected?()=>setSelected(null):onClose}>
    {selected ? (detail.isError&&!selected.ticket?<Failure query={detail}/>:!sale?<Skeleton variant="rows" count={3}/>:
      <div className="grid gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-soft/60 px-3.5 py-2.5">
          <BrandLogo name={sale.store||settings.name} logo={settings.logo} variant="small"/>
          <span className={billStatusClass(sale.status)}>{sale.status}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <strong className="font-mono text-sm sm:text-base text-accent">{sale.number}</strong>
          <span className="text-xs sm:text-sm text-muted">
            {date(sale.createdAt)}
            {sale.lastEditedAt?` · Updated ${date(sale.lastEditedAt)}`:''}
          </span>
        </div>
        {sale.items.length?<ul className="divide-y divide-line rounded-2xl border border-line bg-card/60">{sale.items.map((item,index)=>{
          const qtyText=item.sellUnit&&item.sellUnitName&&item.conversion&&item.conversion!==1000
            ?`${qty(item.sellQuantity??item.quantity)} ${item.sellUnitName} (${qty(item.quantity)} ${item.unit})`
            :`${qty(item.quantity)} ${item.unit}`;
          const mrp=item.originalUnit&&item.originalUnit>item.unitPrice?item.originalUnit:0;
          const variantLabel=item.variantName||item.variant;
          return <li key={index} className="flex flex-wrap items-start justify-between gap-2 p-3">
          <div className="min-w-0 flex-1">
            <strong className="block text-sm font-semibold text-ink">{item.name}{variantLabel?' — '+variantLabel:''}</strong>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
              <span>{qtyText}</span>
              {mrp>0&&<span>MRP <del className="opacity-80">{price(mrp,sale.currency)}</del></span>}
              <span className="font-semibold text-ink">Rate {price(item.unitPrice,sale.currency)}</span>
              {item.appliedOffer&&<span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent">{item.appliedOffer}</span>}
              {!!item.discount&&<span className="bill-discount-tag">Discount -{price(item.discount,sale.currency)}</span>}
            </div>
          </div>
          <strong className="text-sm font-bold text-ink sm:text-base">{price(item.total,sale.currency)}</strong>
        </li>;})}</ul>:<p className="rounded-2xl border border-line bg-soft/50 p-3 text-sm text-muted">All items from the original bill were removed in the bill update.</p>}
        {sale.revisions?.length>0&&(
          <div className="grid gap-1.5 rounded-2xl border border-line bg-soft/60 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-ink">
              <span>Removed / Updated Items</span>
              <span>Original {price(sale.originalTotal,sale.currency)} → {price(sale.total,sale.currency)}</span>
            </div>
            {sale.revisions.map((rev,revIdx)=>(
              <div key={revIdx} className="grid gap-1 border-t border-line/70 pt-1.5">
                <span className="text-muted">
                  {date(rev.editedAt)} · Adjusted -{price(rev.adjustmentAmount||0,sale.currency)} ({(rev.refundMethod||'adjustment').toUpperCase()})
                </span>
                {(rev.removedItems||[]).map((entry,entryIdx)=>(
                  <div key={entryIdx} className="flex items-center justify-between gap-2 text-danger">
                    <span>• {entry.newQuantity===0?'Removed':'Reduced'}: {entry.name}{entry.variant?` (${entry.variant})`:''} · {removedQtyLabel(entry)}</span>
                    <strong>-{price(entry.removedAmount||0,sale.currency)}</strong>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-1.5 rounded-2xl border border-line bg-soft/60 p-3.5 text-sm">
          {sale.edited&&sale.originalTotal>sale.total&&<div className="flex items-center justify-between text-xs text-muted"><span>Original bill total</span><span><del>{price(sale.originalTotal,sale.currency)}</del></span></div>}
          {sale.adjustedTotal>0&&<div className="flex items-center justify-between text-xs font-semibold text-danger"><span>Adjusted / returned on edit</span><span>-{price(sale.adjustedTotal,sale.currency)}</span></div>}
          {mrpTotal>sale.total&&<div className="flex items-center justify-between text-xs text-muted"><span>Actual MRP total</span><span><del>{price(mrpTotal,sale.currency)}</del></span></div>}
          {totalDiscount>0&&<div className="flex items-center justify-between text-xs font-semibold bill-savings-row"><span>Total discount saved</span><span>-{price(totalDiscount,sale.currency)}</span></div>}
          {sale.refunded>0&&<div className="flex items-center justify-between text-xs font-semibold text-danger"><span>Refunded</span><span>{price(sale.refunded,sale.currency)}</span></div>}
          <div className="mt-1 flex items-center justify-between border-t border-line pt-2 text-base font-bold text-ink">
            <span className="flex items-center gap-2">Total paid <span className={billStatusClass(sale.status)}>{sale.status}</span></span>
            <span className="text-accent">{price(sale.total,sale.currency)}</span>
          </div>
        </div>
        <div className="dialog-actions"><BillFile primary path={(selected.ticket?requestBillsPath(selected.ticket):billPath(sale._id))+'/invoice.pdf'+(sale.lastEditedAt?`?v=${encodeURIComponent(sale.lastEditedAt)}`:'')} name={sale.number} ticket={selected.ticket}/>
          <BillFile share path={(selected.ticket?requestBillsPath(selected.ticket):billPath(sale._id))+'/invoice.pdf'+(sale.lastEditedAt?`?v=${encodeURIComponent(sale.lastEditedAt)}`:'')} name={sale.number} ticket={selected.ticket}/></div>
      </div>) : <>
      {summaries.length>0&&<ul className="mb-3 grid gap-2" aria-label="Shopping summaries">{summaries.map(({ticket,row})=>{
        const status=row?.status||ticket.status;
        return <li key={ticket.code} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-line bg-tint p-3">
          <div className="min-w-0"><strong>Shopping summary</strong>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"><span className="break-all font-mono">{ticket.code}</span>{status&&<span>{requestLabels[status]||status}</span>}</p>
          </div>
          <button type="button" className="secondary whitespace-nowrap" onClick={()=>onTicket(ticket)}>Open pass</button>
        </li>;
      })}</ul>}
      {showHistory&&(history.isPending?<Skeleton variant="rows" count={3}/>:history.isError?<Failure query={history}/>:<>
        {history.data.items.length>0&&<ul className="grid gap-2">{history.data.items.map(row=><BillSummary key={row._id} sale={row} onView={()=>setSelected({id:row._id})}/>)}</ul>}
        <Pager page={page} pages={Math.ceil(history.data.total/15)} onPage={setPage}/>
      </>)}
      {!customer&&<p className="text-sm text-muted">Guest bills stay in this tab until you refresh or close it. Sign in with your mobile number to view all your past bills.</p>}
      {recentBills.length>0&&<ul className="mt-2 grid gap-2">{recentBills.map(({ticket,row})=>
        <BillSummary key={ticket.code} sale={row.invoice} ticket={ticket} onView={()=>setSelected({ticket,invoice:row.invoice})}/>
      )}</ul>}
      {tickets.length===0&&(!showHistory||history.data?.total===0)&&<Empty title="No bills yet." description="Your completed purchases will appear here."/>}
    </>}
  </Dialog>;
}
