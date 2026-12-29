import { useEffect,useState } from 'react';
import { motion,useReducedMotion } from 'framer-motion';
import { CircleCheck,MessageCircle,Share2 } from 'lucide-react';
import { internationalMobile,whatsappChatLink } from '../../../Shared/whatsapp.mjs';
import { price } from '../../services/api.js';
import { isNativeAdmin } from '../../services/admin-native.js';
import { shareStaffFile } from '../../services/admin-files.js';
import { message } from '../../store/kiosk.js';
import { Field } from '../ui/index.jsx';

export const invoicePdfPath=(id,version='')=>'/api/v1/admin/sales/'+id+'/invoice.pdf'+(version?'?v='+encodeURIComponent(version):'');

export function InvoiceSharing({sale,paymentSuccess,children}) {
  const [number,setNumber]=useState('');
  const [pdf,setPdf]=useState(null);
  const [sharing,setSharing]=useState(false);
  const [shareError,setShareError]=useState('');
  const reduced=useReducedMotion();
  const native=isNativeAdmin();
  const nativeShare=!native&&window.isSecureContext&&typeof navigator.share==='function'&&typeof navigator.canShare==='function';
  const stored=internationalMobile(sale.buyer?.mobile);
  const phone=stored||internationalMobile(number);
  const customer=sale.buyer?.name||'Walk-in Customer';
  const salePaid=sale.payments.filter(row=>row.type==='sale'&&row.method!=='credit').reduce((total,row)=>total+row.amount,0);
  const credit=sale.payments.filter(row=>row.type==='sale'&&row.method==='credit').reduce((total,row)=>total+row.amount,0);
  const adjustedPaid=sale.revisions?.length?Math.max(0,sale.total-credit):salePaid;
  const amount=price(adjustedPaid,sale.invoice.currency);
  const text=[
    'Hello '+customer+',','Thank you for shopping at '+sale.invoice.name+'!',
    'Invoice: '+sale.number+(sale.revisions?.length?' (Updated)':''),'Total paid: '+amount,'Thank you for visiting.',
  ].join('\n\n');
  const chat=whatsappChatLink(phone,text);
  const pdfVersion=sale.lastEditedAt||sale.revisions?.length||'';

  // Prepare the file before the click so the device share sheet retains user activation.
  useEffect(()=>{
    if(!nativeShare)return;
    const controller=new AbortController();
    async function load() {
      try{
        const response=await fetch(invoicePdfPath(sale._id,pdfVersion),{signal:controller.signal,credentials:'same-origin'});
        if(!response.ok||!response.headers.get('Content-Type')?.includes('application/pdf'))throw new Error('PDF unavailable');
        const file=new File([await response.blob()],sale.number+'.pdf',{type:'application/pdf'});
        if(!controller.signal.aborted)setPdf(navigator.canShare({files:[file]})?{file}:{});
      }catch{if(!controller.signal.aborted)setPdf({});}
    }
    void load();
    return ()=>controller.abort();
  },[nativeShare,sale._id,sale.number,pdfVersion]);

  async function sharePdf() {
    if(!pdf?.file||!phone)return;
    setSharing(true);setShareError('');
    try{
      await navigator.share({title:'Invoice '+sale.number,text,files:[pdf.file]});
      message('Confirm the recipient and send the PDF in your share app.','information');
    }catch(error){
      if(error.name!=='AbortError'){
        const warning='Device sharing is unavailable. Download the PDF and attach it in WhatsApp.';
        setShareError(warning);message(warning,'warning');
      }
    }finally{setSharing(false);}
  }

  return <section className="mb-4 grid gap-4 rounded-2xl border border-line bg-soft p-4 sm:p-5">
    {paymentSuccess&&<motion.div initial={reduced?false:{scale:.85,opacity:0}} animate={{scale:1,opacity:1}}
      className="inline-flex w-fit items-center gap-2 rounded-full bg-tint px-3 py-1.5 text-sm font-semibold text-accent">
      <CircleCheck size={19} aria-hidden="true"/> Payment recorded
    </motion.div>}
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <div className="min-w-0"><dt className="text-muted">Customer</dt><dd className="font-semibold break-words">{customer}</dd></div>
      <div className="min-w-0"><dt className="text-muted">Mobile number</dt><dd className="font-semibold">{phone||'—'}</dd></div>
      <div className="min-w-0"><dt className="text-muted">Invoice number</dt><dd className="font-semibold break-words">{sale.number}</dd></div>
      <div><dt className="text-muted">Total paid</dt><dd className="text-lg font-bold">{amount}</dd></div>
    </dl>
    {!stored&&<div className="grid max-w-sm gap-1">
      <Field placeholder="Enter WhatsApp mobile number" label="Customer WhatsApp mobile number" type="tel" autoComplete="off" maxLength={30} value={number} onChange={event=>setNumber(event.target.value)}/>
      <p className="text-xs text-muted">{number&&!phone?'Enter a valid Indian mobile number or a number with its international country code.':'Enter the recipient’s number to share this invoice.'}</p>
    </div>}
    <div className="flex flex-wrap items-center gap-2">
      {chat?<a className="primary motion-safe:transition-transform motion-safe:hover:-translate-y-0.5" href={chat} target="_blank" rel="noopener noreferrer"
        onClick={()=>message('Review the message in WhatsApp and tap Send when ready.','information')}>
        <MessageCircle size={17}/> Send Bill on WhatsApp
      </a>:<button type="button" className="primary" disabled><MessageCircle size={17}/> Send Bill on WhatsApp</button>}
      {nativeShare&&(!pdf||pdf.file)&&<button type="button" className="secondary" disabled={!pdf?.file||!phone||sharing} onClick={()=>void sharePdf()}>
        <Share2 size={16}/>{!pdf?'Preparing PDF…':sharing?'Opening share sheet…':'Share PDF from this device'}
      </button>}
      {native&&<button type="button" className="secondary" disabled={sharing} onClick={async()=>{
        setSharing(true);
        try { await shareStaffFile(invoicePdfPath(sale._id,pdfVersion),sale.number+'.pdf'); }
        catch(error) { setShareError(error.message); }
        finally { setSharing(false); }
      }}><Share2 size={16}/>{sharing?'Opening share sheet…':'Share invoice PDF'}</button>}
      <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>.secondary]:px-2.5 [&>.secondary]:text-xs sm:[&>.secondary]:px-3.5 sm:[&>.secondary]:text-sm">{children}</div>
    </div>
    {shareError&&<p role="alert" className="text-sm text-muted">{shareError}</p>}
    <div className="grid gap-1 text-xs leading-relaxed text-muted">
      <p>WhatsApp opens with a prepared message. Download the PDF, attach it in the chat, and tap Send.</p>
      {pdf?.file&&<p>With device sharing, choose WhatsApp and select {phone||'the customer'} before sending.</p>}
    </div>
  </section>;
}
