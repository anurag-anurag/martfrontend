import { useRef } from 'react';
import { Copy,MessageCircle,Phone,Plus,Printer,Receipt,Volume2 } from 'lucide-react';
import { maskedMobile,requestLabels } from '../../../Shared/shopping.mjs';
import { internationalMobile,whatsappChatLink } from '../../../Shared/whatsapp.mjs';
import { price,qty } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { Brand,Dialog } from '../ui/index.jsx';
import { displayUnit,phrase } from '../../utils/kiosk.js';
import { BillFile,requestBillsPath } from './bills.jsx';
import { printDocument } from '../../services/print-document.js';
import { BillingPass } from './billing-pass.jsx';

const stages={pending:'Order pass ready',retrieved:'Request received',processing:'Billing in progress'};

// Temporary Surya QR contact used until a shop contact is set in Store Branding.
const defaultConfirmationPhone = '+91 73888 63514';

function callNumber(value) {
  const compact = value?.trim().replace(/[\s()-]/g, '') || '';
  return internationalMobile(compact) || (/^\+?\d{8,15}$/.test(compact) ? compact : '');
}

function itemQuantity(item,locale) {
  const unit = item.sellUnitName || item.sellUnit || item.unit;
  const quantity = qty(item.sellQuantity ?? item.quantity);
  return unit ? quantity + ' ' + displayUnit(unit, locale) : String(quantity);
}

function confirmationMessage(data, customerName, settings, locale) {
  const t = (en, hi) => phrase(locale, en, hi);
  const amount = value => price(value, data.currency, locale);
  const showPrices = settings.experience.prices;
  const items = data.items.map((item, index) => {
    const vTitle = item.variantName || item.variant;
    const name = vTitle ? item.name + ' (' + vTitle + ')' : item.name;
    const quantity = t('Qty ', 'मात्रा ') + itemQuantity(item, locale);
    const unitPrice = showPrices && Number.isInteger(item.unitPrice) ? amount(item.unitPrice) + t(' each',' प्रति इकाई') : '';
    const lineTotal = showPrices && Number.isInteger(item.total) ? t('Total ','कुल ') + amount(item.total) : '';
    return (index + 1) + '. ' + name + ' — ' + [quantity, unitPrice, lineTotal].filter(Boolean).join(' · ');
  });
  return [
    t('Hello ', 'नमस्ते ') + settings.name + ',',
    t('Please confirm my shopping order.', 'कृपया मेरे खरीदारी ऑर्डर की पुष्टि करें।'),
    t('Billing pass reference', 'बिलिंग पास संदर्भ') + ': ' + data.code,
    t('Customer', 'ग्राहक') + ': ' + customerName,
    '',
    ...items,
    ...(showPrices && Number.isInteger(data.estimatedTotal) ? [
      '',
      ...(data.totalSavings > 0 ? [t('Total savings', 'कुल बचत') + ': ' + amount(data.totalSavings)] : []),
      t('Estimated total', 'अनुमानित कुल') + ': ' + amount(data.estimatedTotal),
    ] : []),
  ].join('\n');
}

function shopContact(settings) {
  const publicPhones = [settings.branding?.phone, settings.phone];
  const whatsappSetting = settings.branding?.whatsapp;
  const configuredPhone = [...publicPhones, whatsappSetting].find(value => callNumber(value));
  const phone = configuredPhone || defaultConfirmationPhone;
  const whatsapp = [whatsappSetting, ...publicPhones].map(internationalMobile).find(Boolean)
    || (!configuredPhone && internationalMobile(defaultConfirmationPhone));
  return {phone, whatsapp};
}

function OrderConfirmation({data,customerName,settings,locale,phone,whatsapp,detailsError,onRetryDetails,compact=false}) {
  const t = (en, hi) => phrase(locale, en, hi);
  const text = !detailsError && data.items?.length ? confirmationMessage(data, customerName, settings, locale) : '';
  const chat = text && (whatsappChatLink(whatsapp, text) || 'https://wa.me/?text=' + encodeURIComponent(text));
  const callLabel = t('Call to confirm order','पुष्टि के लिए कॉल करें');
  const chatLabel = t('WhatsApp order details', 'WhatsApp पर ऑर्डर विवरण');
  const chatIcon = <span className="relative size-5 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true">
    <MessageCircle size={20}/><Phone size={10} className="absolute top-[5px] left-[5px]"/>
  </span>;
  return <section className={'pass-confirmation'+(compact?' pass-confirmation-compact':'')+' print:hidden'} aria-label={t('Confirm your order','ऑर्डर की पुष्टि करें')}>
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm text-ink">{t('Confirm order by','ऑर्डर की पुष्टि करें')}</h3>
      <div className="flex shrink-0 items-center gap-1.5">
        <a className="icon-button pass-action" href={'tel:' + callNumber(phone)} aria-label={callLabel} title={callLabel}>
          <Phone size={18} className="text-accent" aria-hidden="true"/>
        </a>
        {chat ? <a className="icon-button pass-action" href={chat} target="_blank" rel="noopener noreferrer" aria-label={chatLabel} title={chatLabel}>
          {chatIcon}
        </a> : <button className="icon-button pass-action" type="button" aria-label={chatLabel} title={chatLabel} disabled>
          {chatIcon}
        </button>}
      </div>
    </div>
    {chat && !whatsapp && <p className="text-xs text-muted">{t('Choose the shop’s chat in WhatsApp.', 'WhatsApp में दुकान की चैट चुनें।')}</p>}
    {!chat && (detailsError ? <button className="secondary w-full justify-center" type="button" onClick={onRetryDetails}>
      {t('Retry loading order details', 'ऑर्डर विवरण दोबारा लोड करें')}
    </button> : <p className="text-xs text-muted" role="status">{t('Loading order details…', 'ऑर्डर विवरण लोड हो रहे हैं…')}</p>)}
  </section>;
}

export function ShoppingPass({ticket,status,settings,locale,onDone,onClose,onVoice,onBills,onAddMore,detailsError,onRetryDetails}) {
  const paper=useRef(null);
  const t=(en,hi)=>phrase(locale,en,hi);
  const data={...ticket,...status};
  const live=['pending','retrieved','processing'].includes(data.status);
  const sale=data.invoice;
  const showPass=live&&settings.experience.qrCheckout&&!!ticket.code;
  const shopDetails=showPass?shopContact(settings):null;
  const confirmation=showPass&&!sale ? shopDetails : null;
  const payment=sale?.status==='Paid'?'Payment Successful':sale?.status==='Credit recorded'?'Sale recorded on credit':sale?'Invoice Ready':null;
  const time=value=>value?new Intl.DateTimeFormat(locale==='hi'?'hi-IN':'en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:settings.timezone}).format(new Date(value)):'—';
  const contact={...ticket.displayContact,name:status?.customerName ?? ticket.displayContact?.name};
  const displayMobile=status?.customerMobileMasked || maskedMobile(contact.mobile);
  const copy=async()=>{
    try{await navigator.clipboard.writeText(ticket.code);message(t('Reference copied','संदर्भ कॉपी हुआ'));}
    catch{message(t('Select the reference to copy it manually.','संदर्भ चुनकर कॉपी करें।'),'error');}
  };
  return <Dialog wide fixedHeader className="pass-dialog" title={t('Your shopping pass','आपका खरीदारी पास')} onClose={onClose}>
    <div ref={paper} className="shopping-pass" data-has-pass={showPass||undefined}>
      {showPass&&<BillingPass orderReference={ticket.code} locale={locale} onCopy={copy}>
        {confirmation&&<OrderConfirmation {...{data,settings,locale,detailsError,onRetryDetails}} {...confirmation}
          customerName={contact.name||t('Guest customer','अतिथि ग्राहक')} compact/>}
      </BillingPass>}
      <div className="shopping-pass-details">
        <section className="pass-summary">
        <div className="flex flex-wrap items-center justify-between gap-2">{!showPass&&<Brand name={settings.name} logo={settings.logo} small/>}
          <span className={'status '+(live||sale?'active':'archived')}>{payment||stages[data.status]||requestLabels[data.status]}</span></div>
        <dl className="pass-facts">
          {!showPass&&<div className="pass-reference-row">
            <dt>{t('Counter reference','काउंटर संदर्भ')}</dt>
            <dd className="flex min-w-0 items-center gap-1">
              <strong className="pass-reference">{ticket.code}</strong>
              <button className="icon-button" type="button" onClick={copy} aria-label={t('Copy reference','संदर्भ कॉपी करें')} title={t('Copy reference','संदर्भ कॉपी करें')}><Copy size={16} aria-hidden="true"/></button>
            </dd>
          </div>}
          {contact?.name&&<div><dt>{t('Customer','ग्राहक')}</dt><dd>{contact.name}</dd></div>}
          {displayMobile&&<div><dt>{t('Mobile','मोबाइल')}</dt><dd>{displayMobile}</dd></div>}
          {shopDetails?.phone&&<div><dt>{t('Shop mobile','दुकान का मोबाइल')}</dt><dd>{shopDetails.phone}</dd></div>}
          <div><dt>{t('Created','बनाया गया')}</dt><dd>{time(data.createdAt)}</dd></div>
          {live&&<div><dt>{t('Valid until','मान्य समय')}</dt><dd>{time(ticket.expiresAt)}</dd></div>}
          {!sale&&data.estimatedTotal!==undefined&&<div className="pass-total"><dt>{t('Estimated order total','अनुमानित कुल')}</dt><dd>{price(data.estimatedTotal,data.currency,locale)}</dd></div>}
        </dl>
        <ul className="pass-items">{(sale?.items||data.items||[]).map((item,index)=>{
          const variantLabel=item.variantName||item.variant;
          return <li key={index} className="pass-item">
          <div className="flex min-w-0 items-center gap-2.5">
            {item.variantImage && <img src={item.variantImage} alt="" className="size-9 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5"/>}
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{item.name}{variantLabel?' — '+variantLabel:''}</p>
              <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
                <span>{t('Qty ','मात्रा ')}{itemQuantity(item,locale)}</span>
                {Number.isInteger(item.unitPrice)&&<span>{price(item.unitPrice,data.currency,locale)}{t(' each',' प्रति इकाई')}</span>}
              </p>
            </div>
          </div>
          {Number.isInteger(item.total)&&<strong className="self-start whitespace-nowrap tabular-nums">{price(item.total,data.currency,locale)}</strong>}
        </li>;})}</ul>
        {sale?<p className="text-sm"><strong>Invoice Ready</strong> · {sale.number} · {price(sale.total,sale.currency,locale)}</p>
          :live&&!showPass&&<p className="text-sm">{t('Show this pass at the billing counter.','यह पास बिलिंग काउंटर पर दिखाएँ।')}</p>}
        {ticket.owner==='guest'&&sale&&<p className="text-sm text-muted">Download your bill before refreshing or closing this page.</p>}
        </section>
      </div>
    </div>
    <div className="pass-footer">
      <div className="pass-footer-tools">
        <div className="pass-footer-icons">
          {onVoice&&<button className="icon-button" type="button" aria-label={t('Read counter instructions','काउंटर निर्देश सुनें')} title={t('Listen','सुनें')} onClick={onVoice}><Volume2 size={17}/></button>}
          <button className="icon-button" type="button" aria-label={t('Print shopping pass','पास प्रिंट करें')} title={t('Print shopping pass','पास प्रिंट करें')} onClick={()=>printDocument(paper.current)}><Printer size={17}/></button>
        </div>
        <button className="secondary pass-footer-done" type="button" onClick={onDone}>{t('Done','हो गया')}</button>
      </div>
      <div className="pass-footer-actions">
        {live&&onAddMore&&<button className="secondary" type="button" onClick={onAddMore}><Plus size={16}/>{t('Add more items','और सामान जोड़ें')}</button>}
        {sale?<BillFile primary ticket={ticket} path={requestBillsPath(ticket)+'/invoice.pdf'} name={sale.number}>Download Invoice</BillFile>
          :live&&<BillFile primary ticket={ticket} path={requestBillsPath(ticket)+'/summary.pdf'} name={'shopping-summary-'+ticket.code}>Download Shopping Summary</BillFile>}
        {sale&&<button className="secondary" type="button" onClick={onBills}><Receipt size={16}/>{t('My Bills','मेरे बिल')}</button>}
      </div>
    </div>
  </Dialog>;
}