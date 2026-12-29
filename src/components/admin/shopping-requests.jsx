import { motion,useReducedMotion } from 'framer-motion';
import { useEffect,useState } from 'react';
import { ArrowLeft,LoaderCircle,Receipt,ScanLine,Search,X } from 'lucide-react';
import { maskedMobile,requestLabels } from '../../../Shared/shopping.mjs';
import { parameters,send,price,qty } from '../../services/api.js';
import { Dialog,useAdmin,useAction } from '../ui/index.jsx';
import { Data,Table,status,useCompactAdmin } from './shared.jsx';
import { message } from '../../store/kiosk.js';
import { RequestCodeReader } from './request-code-reader.jsx';

const referencePattern = /^[A-Z0-9]{8,32}$/i;
const generatedReference = /^(?=[A-F0-9]{10}$)[A-F0-9]*[A-F][A-F0-9]*$/i;

export function ShoppingRequests({cartBusy,store,accept,onClose,initialCode,mode}) {
  const [query,setQuery]=useState(initialCode),[scanner,setScanner]=useState(mode==='scan');
  const [selected,setSelected]=useState(null),[working,setWorking]=useState(false),[error,setError]=useState('');
  const [search,setSearch]=useState(''),[confirmed,setConfirmed]=useState(false);
  const reduced=useReducedMotion();
  const requests=useAdmin('requests','/admin/requests?'+parameters({q:search}),!scanner);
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
  const requestError=error=>error instanceof TypeError?'Network unavailable. Check your connection and try again.':
    error.status>=500?'Billing service unavailable. Try again shortly.':error.message;
  const retrieve=async (value,scanned=false)=>{
    if(working)return;
    const code=value.trim().toUpperCase();
    if(!referencePattern.test(code)){setError('Enter a valid billing pass reference.');return;}
    setConfirmed(false);setWorking(true);setError('');setQuery(code);setScanner(false);setSelected(null);
    try{
      const row=await send('/admin/requests/retrieve',{code});
      setSelected(row);
      message('Billing pass retrieved',scanned?'qr-scan':'success');
      if(!cartBusy&&!row.priceChanged)await load(row,false);
    }catch(error){setError(requestError(error));}
    finally{setWorking(false);}
  };
  useEffect(()=>{if(initialCode)void retrieve(initialCode);},[initialCode]);
  const confirm=async()=>{
    setWorking(true);setError('');
    try{await load(selected,confirmed);}
    catch(error){setError(requestError(error));}
    finally{setWorking(false);}
  };
  const find = event => {
    event.preventDefault();
    const term=query.trim();
    if((mode==='reference'||scanner) ? referencePattern.test(term) : generatedReference.test(term)) {
      void retrieve(term);
      return;
    }
    setError('');
    setSelected(null);
    setSearch(term);
  };
  const clear = () => {setQuery('');setSearch('');setSelected(null);setError('');};
  const compact = useCompactAdmin();
  return <Dialog wide fixedHeader fullscreenMobile={compact} className={compact ? 'admin-sheet pos-request-sheet' : 'pos-request-sheet'} title="Shopping requests" onClose={onClose}>
    <div className="grid gap-3">
      {scanEnabled&&scanner&&<RequestCodeReader onCode={value=>void retrieve(value,true)}/>}
      <form className="pos-request-search" onSubmit={find}>
        <div className="search">
          <input aria-label="Name, mobile or billing reference" placeholder="Name, mobile or reference"
            value={query} maxLength={120} onChange={event=>{setQuery(event.target.value);if(!event.target.value.trim())clear();}}/>
          {query&&<button type="button" className="icon-button pos-request-clear" aria-label="Clear search"
            title="Clear search" disabled={working} onClick={clear}><X size={17} aria-hidden="true"/></button>}
        </div>
        <button type="submit" className="icon-button pos-icon" aria-label="Search shopping requests"
          title="Search shopping requests" disabled={working}>
          {working?<LoaderCircle size={18} aria-hidden="true" className="animate-spin"/>:<Search size={18} aria-hidden="true"/>}
        </button>
        {scanEnabled&&<button type="button" className="icon-button pos-icon" aria-label={scanner?'Close scanner':'Scan pass barcode'}
          title={scanner?'Close scanner':'Scan pass barcode'} aria-expanded={scanner} disabled={working} onClick={()=>setScanner(!scanner)}>
          <ScanLine size={18} aria-hidden="true"/>
        </button>}
      </form>
      {error&&<p role="alert" className="form-error">{error}</p>}
      {selected?<motion.section key={selected.code} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{selected.code}</strong>{status(requestLabels[selected.status])}</div>
        <div className="flex flex-wrap gap-2 text-sm"><strong>{selected.contact.name||'Guest'}</strong>{selected.contact.mobile&&<span className="text-muted">{selected.contact.mobile}</span>}</div>
        <Table rows={selected.items} columns={[
          ['Product',item=>(
            <div className="flex items-center gap-2 min-w-0">
              {item.variantImage && <img src={item.variantImage} alt="" className="size-9 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5"/>}
              <div className="min-w-0">
                <strong className="block truncate">{item.name}</strong>
                {(item.variantName||item.variant) && (
                  <small className="block truncate text-xs text-muted">
                    {item.variantName || item.variant}
                  </small>
                )}
              </div>
            </div>
          )],
          ['Requested',item=>item.sellUnit&&item.sellUnitName&&item.conversion&&item.conversion!==1000?`${qty(item.sellQuantity??item.quantity)} ${item.sellUnitName} (${qty(item.quantity)})`:qty(item.quantity)],['Available',item=>qty(item.available)],
          ['Selling price',item=>item.total==null?'—':price(item.sellingPrice,store.currency)],
          ['Savings',item=>item.savings?price(item.savings,store.currency):'—'],
          ['Current total',item=>item.total==null?'Unavailable':price(item.total,store.currency)],
        ]}/>
        {selected.priceChanged&&<label className="flex gap-2 rounded-xl border border-line bg-tint p-3 text-sm"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>I reviewed the updated prices and offers</label>}
        {cartBusy&&<p className="text-sm text-muted">Clear the current bill before loading this request.</p>}
        <div className="pos-request-actions">
          <button type="button" className="icon-button pos-icon" aria-label="Back to requests" title="Back to requests"
            onClick={()=>{clear();void requests.refetch();}}><ArrowLeft size={17} aria-hidden="true"/></button>
          <button type="button" className="icon-button pos-icon" aria-label="Load bill" title="Load bill"
            disabled={cartBusy||working||selected.priceChanged&&!confirmed} onClick={confirm}><Receipt size={18} aria-hidden="true"/></button>
        </div>
      </motion.section>:!scanner&&<div className="pos-request-results">
        <Data query={requests} loading="request-table">{rows=><Table rows={rows} empty="No pending requests" stackOnPhone columns={[
          ['Customer',row=>row.contact.name||'Guest'],['Mobile',row=>maskedMobile(row.contact.mobile)||'—'],
          ['Products',row=>row.items.length],['Status',row=>status(requestLabels[row.status])],
          ['Actions',row=><div className="pos-request-actions">
            <button type="button" className="icon-button pos-icon" aria-label="Open in POS" title="Open in POS"
              disabled={working} onClick={()=>void retrieve(row.code)}><Receipt size={17} aria-hidden="true"/></button>
            <button type="button" className="icon-button pos-icon danger" aria-label="Cancel request" title="Cancel request"
              disabled={working} onClick={()=>action(()=>send('/admin/requests/'+row._id+'/cancel'),'Request cancelled').catch(()=>{})}><X size={17} aria-hidden="true"/></button>
          </div>],
        ]}/>}</Data>
      </div>}
    </div>
  </Dialog>;
}

