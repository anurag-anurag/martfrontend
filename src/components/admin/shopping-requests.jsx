import { motion,useReducedMotion } from 'framer-motion';
import { useEffect,useState } from 'react';
import { Receipt,ScanLine,Search } from 'lucide-react';
import { maskedMobile,requestLabels } from '../../../Shared/shopping.mjs';
import { parameters,send,price,qty } from '../../services/api.js';
import { Dialog,Field,useAdmin,useAction } from '../ui/index.jsx';
import { Data,Table,status } from './shared.jsx';
import { message } from '../../store/kiosk.js';
import { QrReader } from './qr-reader.jsx';

export function ShoppingRequests({cartBusy,store,accept,onClose,initialCode,openScanner}) {
  const [code,setCode]=useState(initialCode),[scanner,setScanner]=useState(openScanner);
  const [selected,setSelected]=useState(null),[working,setWorking]=useState(false),[error,setError]=useState('');
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[confirmed,setConfirmed]=useState(false);
  const reduced=useReducedMotion();
  const requests=useAdmin('requests','/admin/requests?'+parameters({q:search}));
  const action=useAction();
  const scanEnabled=store.experience.mode==='shopping'&&store.experience.shoppingBag&&store.experience.qrCheckout;
  const load=async (record,approved)=>{
    const row=await send('/admin/requests/'+record._id+'/process');
    if(row.quote!==record.quote||row.priceChanged&&!approved){
      setSelected(row);setConfirmed(false);
      setError('The quote changed. Review the latest prices before continuing.');
      return;
    }
    accept(row);
  };
  const retrieve=async (value,scanned=false)=>{
    setConfirmed(false);setWorking(true);setError('');setCode(value);setScanner(false);setSelected(null);
    try{
      const row=await send('/admin/requests/retrieve',{code:value.trim()});
      setSelected(row);
      message('Shopping request retrieved',scanned?'qr-scan':'success');
      if(!cartBusy&&!row.priceChanged)await load(row,false);
    }catch(error){setError(error.message);}
    finally{setWorking(false);}
  };
  useEffect(()=>{if(initialCode)void retrieve(initialCode);},[initialCode]);
  const confirm=async()=>{
    setWorking(true);setError('');
    try{await load(selected,confirmed);}
    catch(error){setError(error.message);}
    finally{setWorking(false);}
  };
  return <Dialog wide fixedHeader className="admin-sheet" title="Shopping requests" onClose={onClose}>
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <form className="request-search" onSubmit={event=>{event.preventDefault();void retrieve(code);}}>
          <div className="search"><Search size={17}/><input value={code} onChange={event=>setCode(event.target.value)} placeholder="Enter reference number or use a USB scanner" aria-label="Shopping request code" maxLength={32} required/></div>
          <button className="primary" disabled={working}>{working?'Finding…':'Find Shopping Request'}</button>
        </form>
        {scanEnabled&&<button className="secondary" disabled={working} onClick={()=>setScanner(!scanner)}><ScanLine size={17}/>{scanner?'Close scanner':'Scan QR'}</button>}
      </div>
      {scanEnabled&&scanner&&<QrReader onCode={value=>void retrieve(value,true)}/>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      {selected?<motion.section key={selected.code} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{selected.code}</strong>{status(requestLabels[selected.status])}</div>
        <div className="flex flex-wrap gap-2 text-sm"><strong>{selected.contact.name||'Guest'}</strong>{selected.contact.mobile&&<span className="text-muted">{selected.contact.mobile}</span>}</div>
        <Table rows={selected.items} columns={[
          ['Product','name'],['Requested',item=>qty(item.quantity)],['Available',item=>qty(item.available)],
          ['Selling price',item=>item.total==null?'—':price(item.sellingPrice,store.currency)],
          ['Savings',item=>item.savings?price(item.savings,store.currency):'—'],
          ['Current total',item=>item.total==null?'Unavailable':price(item.total,store.currency)],
        ]}/>
        {selected.priceChanged&&<label className="flex gap-2 rounded-xl border border-line bg-tint p-3 text-sm"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>I reviewed the updated prices and offers</label>}
        {cartBusy&&<p className="text-sm text-muted">Clear the current bill before loading this request.</p>}
        <div className="flex flex-wrap gap-2">
          <button className="secondary" onClick={()=>{setSelected(null);requests.refetch();}}>Back to requests</button>
          <button className="primary" disabled={cartBusy||working||selected.priceChanged&&!confirmed} onClick={confirm}>{working?'Checking…':'Load bill'}</button>
        </div>
      </motion.section>:<>
        <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();setSearch(query.trim());}}>
          <Field label="Search by customer name or mobile" value={query} onChange={e=>setQuery(e.target.value)} maxLength={120}/>
          <button className="secondary">Search pending requests</button>
          {search&&<button type="button" className="text-button" onClick={()=>{setQuery('');setSearch('');}}>Clear search</button>}
        </form>
        <Data query={requests}>{rows=><Table rows={rows} empty="No pending requests" stackOnPhone columns={[
          ['Customer',row=>row.contact.name||'Guest'],['Mobile',row=>maskedMobile(row.contact.mobile)||'—'],
          ['Products',row=>row.items.length],['Status',row=>status(requestLabels[row.status])],
          ['',row=><div className="flex flex-wrap gap-2"><button className="secondary" disabled={working} onClick={()=>void retrieve(row.code)}><Receipt size={16}/>Open in POS</button>
            <button className="text-button danger" onClick={()=>action(()=>send('/admin/requests/'+row._id+'/cancel'),'Request cancelled').catch(()=>{})}>Cancel</button></div>],
        ]}/>}</Data>
      </>}
    </div>
  </Dialog>;
}
