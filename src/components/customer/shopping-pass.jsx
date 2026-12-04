import { useRef } from 'react';
import { Copy,Printer,Receipt,Volume2 } from 'lucide-react';
import { maskedMobile,requestLabels } from '../../../Shared/shopping.mjs';
import { price,qty } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { Brand,Dialog } from '../ui/index.jsx';
import { phrase } from '../../utils/kiosk.js';
import { BillFile,requestBillsPath } from './bills.jsx';
import { printDocument } from '../../services/print-document.js';

const stages={pending:'QR Ready · Payment Pending',retrieved:'Request Received · Payment Pending',processing:'Billing in Progress · Payment Pending'};

export function ShoppingPass({ticket,status,settings,locale,onDone,onClose,onVoice,onBills}) {
  const paper=useRef(null);
  const t=(en,hi)=>phrase(locale,en,hi);
  const data={...ticket,...status};
  const live=['pending','retrieved','processing'].includes(data.status);
  const sale=data.invoice;
  const showQr=live&&settings.experience.qrCheckout&&ticket.qr;
  const payment=sale?.status==='Paid'?'Payment Successful':sale?.status==='Credit recorded'?'Sale recorded on credit':sale?'Invoice Ready':null;
  const time=value=>value?new Intl.DateTimeFormat(locale==='hi'?'hi-IN':'en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:settings.timezone}).format(new Date(value)):'—';
  const contact=ticket.displayContact;
  const copy=async()=>{
    try{await navigator.clipboard.writeText(ticket.code);message(t('Reference copied','संदर्भ कॉपी हुआ'));}
    catch{message(t('Select the reference to copy it manually.','संदर्भ चुनकर कॉपी करें।'),'error');}
  };
  return <Dialog wide fixedHeader className="pass-dialog" title={t('Your shopping pass','आपका खरीदारी पास')} onClose={onClose}>
    <div ref={paper} className="shopping-pass">
      <section className="pass-code">
        {showQr&&<>
          <p className="text-xs font-semibold text-muted">{t('Shopping request QR','खरीदारी अनुरोध क्यूआर')}</p>
          <div className="qr-surface"><img src={ticket.qr} width={230} height={230} alt={t('Shopping request QR code','खरीदारी अनुरोध क्यूआर कोड')}/></div>
        </>}
        <p className="text-xs text-muted">{t('Counter reference','काउंटर संदर्भ')}</p>
        <strong className="pass-reference">{ticket.code}</strong>
        <button className="secondary min-h-9" type="button" onClick={copy}><Copy size={15}/>{t('Copy reference','संदर्भ कॉपी करें')}</button>
      </section>
      <section className="pass-summary">
        <div className="flex flex-wrap items-center justify-between gap-2"><Brand name={settings.name} logo={settings.logo} small/>
          <span className={'status '+(live||sale?'active':'archived')}>{payment||stages[data.status]||requestLabels[data.status]}</span></div>
        <dl className="pass-facts">
          {contact?.name&&<div><dt>{t('Customer','ग्राहक')}</dt><dd>{contact.name}</dd></div>}
          {contact?.mobile&&<div><dt>{t('Mobile','मोबाइल')}</dt><dd>{maskedMobile(contact.mobile)}</dd></div>}
          <div><dt>{t('Created','बनाया गया')}</dt><dd>{time(data.createdAt)}</dd></div>
          {live&&<div><dt>{t('Valid until','मान्य समय')}</dt><dd>{time(ticket.expiresAt)}</dd></div>}
          {!sale&&data.estimatedTotal!==undefined&&<div className="pass-total"><dt>{t('Estimated payable','अनुमानित देय')}</dt><dd>{price(data.estimatedTotal,data.currency,locale)}</dd></div>}
        </dl>
        <ul className="grid gap-2 text-sm">{(sale?.items||data.items||[]).map((item,index)=><li key={index} className="flex flex-wrap justify-between gap-2">
          <span>{item.name} · {qty(item.quantity)}{Number.isInteger(item.unitPrice)?' × '+price(item.unitPrice,data.currency,locale):''}</span>
          {Number.isInteger(item.total)&&<strong>{price(item.total,data.currency,locale)}</strong>}
        </li>)}</ul>
        {sale?<p className="text-sm"><strong>Invoice Ready</strong> · {sale.number} · {price(sale.total,sale.currency,locale)}</p>
          :live&&<p className="text-sm">{t('Show this pass at the billing counter.','यह पास बिलिंग काउंटर पर दिखाएँ।')}</p>}
        {ticket.owner==='guest'&&<p className="text-sm text-muted">Download your bill before refreshing or closing this page.</p>}
      </section>
    </div>
    <div className="dialog-actions mt-4">
      {onVoice&&<button className="icon-button" type="button" aria-label={t('Read counter instructions','काउंटर निर्देश सुनें')} onClick={onVoice}><Volume2 size={17}/></button>}
      <button className="secondary" type="button" onClick={()=>printDocument(paper.current)}><Printer size={16}/>{t('Print shopping pass','पास प्रिंट करें')}</button>
      {sale?<BillFile primary ticket={ticket} path={requestBillsPath(ticket)+'/invoice.pdf'} name={sale.number}>Download Invoice</BillFile>
        :live&&<BillFile primary ticket={ticket} path={requestBillsPath(ticket)+'/summary.pdf'} name={'shopping-summary-'+ticket.code}>Download Shopping Summary</BillFile>}
      {sale&&<button className="secondary" type="button" onClick={onBills}><Receipt size={16}/>{t('My Bills','मेरे बिल')}</button>}
      <button className="secondary" type="button" onClick={onDone}>{t('Done','हो गया')}</button>
    </div>
  </Dialog>;
}
