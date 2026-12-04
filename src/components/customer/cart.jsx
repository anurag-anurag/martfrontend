import { indianMobile } from '../../../Shared/shopping.mjs';
import { priceLine } from '../../../Shared/pricing.mjs';
import { useMemo,useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight,Minus,Plus } from 'lucide-react';
import { api,imageFor,price,qty,send } from '../../services/api.js';
import { message,useKiosk } from '../../store/kiosk.js';
import { Dialog,Empty,Field } from '../ui/index.jsx';
import { RetailPrice } from './retail-price.jsx';
import { phrase,localName,wholeUnit,displayUnit } from '../../utils/kiosk.js';

export function Cart({onClose,settings,locale,customer,onIssued}) {
  const t=(en,hi)=>phrase(locale,en,hi);
  const {cart,quantity,clearCart,setTicket}=useKiosk();
  const [contactOpen,setContactOpen]=useState(false),[contact,setContact]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const policy=settings.experience;
  const lookup=useQuery({queryKey:['customer','request-contact',customer?._id],queryFn:()=>api('/customer/request-contact'),enabled:contactOpen&&!!customer});
  const ids=useMemo(()=>[...new Set(cart.map(item=>item.product._id))].sort().join(','),[cart]);
  const latest=useQuery({queryKey:['catalog','bag-prices',ids],enabled:!!ids,queryFn:async()=>Object.fromEntries(await Promise.all(ids.split(',').map(async id=>[id,await api('/catalog/products/'+id).catch(()=>null)])))});
  const showPrices=policy.prices&&cart.every(item=>Number.isInteger(item.product.price));
  const current=item=>latest.data?.[item.product._id]||item.product;
  const itemQuote=({product,variant,quantity})=>{
    const row=current({product});
    return priceLine(Number.isInteger(row.price)?row:product,variant,quantity,settings.taxEnabled?row.tax:0,0,row.pricingDay);
  };
  const totals=showPrices?cart.reduce((sum,item)=>{
    const row=itemQuote(item);
    return {original:sum.original+row.original,savings:sum.savings+row.savings,total:sum.total+row.total,gst:sum.gst+row.gst};
  },{original:0,savings:0,total:0,gst:0}):null;
  const name=contact.name??lookup.data?.name??customer?.name??'';
  const mobile=contact.mobile??indianMobile(lookup.data?.mobile)??'';
  const mobileRequired=!customer&&policy.requireGuestMobile;
  const submit=async event=>{
    event.preventDefault();
    const version=useKiosk.getState().sessionVersion;
    const number=indianMobile(mobile);
    if(number===null||mobileRequired&&!number){setError(t('Enter a valid Indian mobile number.','सही भारतीय मोबाइल नंबर दर्ज करें।'));return;}
    setBusy(true);setError('');
    try {
      const result=await send('/catalog/requests',{contact:{name:name.trim(),mobile:number},items:cart.map(({product,variant,quantity})=>({product:product._id,variant,quantity}))});
      if(version!==useKiosk.getState().sessionVersion)return;
      clearCart();setTicket({...result,owner:customer?.mobileVerified?'verified':customer?'current':'guest',displayContact:{name:name.trim(),mobile:number}});
      message(t('Shopping request created','खरीदारी अनुरोध बन गया'),result.qr?'qr-created':'success');
      onIssued();
    }catch(error){if(version===useKiosk.getState().sessionVersion)setError(error.message);}
    finally{setBusy(false);}
  };
  return <Dialog fixedHeader title={contactOpen?t('Customer details','ग्राहक की जानकारी'):t('Your shopping bag','आपका खरीदारी बैग')} onClose={onClose}>
    {contactOpen?<form className="grid gap-3" onSubmit={submit}>
      <Field label={t('Customer full name','ग्राहक का पूरा नाम')} autoComplete="name" readOnly={customer?.shoppingOnly} required={policy.requireCustomerName} minLength={2} maxLength={120} value={name} onChange={e=>setContact(row=>({...row,name:e.target.value}))}/>
      <Field label={mobileRequired||customer?.shoppingOnly?t('Mobile number','मोबाइल नंबर'):t('Mobile number (optional)','मोबाइल नंबर (वैकल्पिक)')} type="tel" inputMode="tel" autoComplete="tel-national" readOnly={customer?.shoppingOnly} required={mobileRequired} maxLength={25} value={mobile} onChange={e=>setContact(row=>({...row,mobile:e.target.value}))}/>
      {error&&<p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions"><button className="secondary" type="button" disabled={busy} onClick={()=>{setContactOpen(false);setError('');}}>{t('Back to bag','बैग पर लौटें')}</button>
        <button className="primary" disabled={busy}>{busy?t('Creating…','बन रहा है…'):t('Create shopping pass','खरीदारी पास बनाएं')}</button></div>
    </form>:cart.length?<div className="grid gap-4">
      <div className="cart-list">{cart.map(item=>{
        const product=current(item),available=product.stock?.[item.variant||'base']||0;
        const step=wholeUnit(product.unit)?1000:Math.min(item.quantity,1000);
        return <div className="cart-row" key={item.key}><div className="cart-item"><img className="cart-thumb" src={imageFor(product)} loading="lazy" alt=""/>
          <div><strong>{localName(product,locale)}</strong><small>{product.variants.find(v=>v.key===item.variant)?.name||displayUnit(product.unit,locale)}</small></div></div>
          <div className="stepper"><button aria-label={t('Decrease quantity','मात्रा घटाएं')} onClick={()=>quantity(item.key,item.quantity-step)}><Minus size={16}/></button>{qty(item.quantity)}
          <button aria-label={t('Increase quantity','मात्रा बढ़ाएं')} disabled={item.quantity>=available} onClick={()=>quantity(item.key,Math.min(item.quantity+step,available))}><Plus size={16}/></button></div>
          {showPrices&&<RetailPrice compact quote={itemQuote(item)} currency={settings.currency} locale={locale}/>}
        </div>;
      })}</div>
      {totals&&<dl className="grid gap-1 rounded-xl bg-soft p-3 text-sm">
        {!!totals.savings&&<><div className="flex justify-between"><dt>{t('Original total MRP','मूल कुल एमआरपी')}</dt><dd>{price(totals.original,settings.currency,locale)}</dd></div><div className="flex justify-between"><dt>{t('Total savings','कुल बचत')}</dt><dd>{price(totals.savings,settings.currency,locale)}</dd></div></>}
        {!!totals.gst&&<div className="flex justify-between"><dt>GST</dt><dd>{price(totals.gst,settings.currency,locale)}</dd></div>}
        <div className="flex justify-between font-semibold"><dt>{t('Estimated total','अनुमानित कुल')}</dt><dd>{price(totals.total,settings.currency,locale)}</dd></div>
      </dl>}
      <button className="primary store-cart-checkout" onClick={()=>setContactOpen(true)}>{t(policy.qrCheckout?'Generate Shopping QR':'Generate shopping request',policy.qrCheckout?'खरीदारी क्यूआर बनाएं':'खरीदारी अनुरोध बनाएं')}<ArrowRight size={17}/></button>
    </div>:<Empty title={t('Your bag is empty','आपका बैग खाली है')}/>}
  </Dialog>;
}
