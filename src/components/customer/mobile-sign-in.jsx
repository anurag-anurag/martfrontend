import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Phone, UserRound } from 'lucide-react';
import { triggerHaptic } from '../../services/platform.js';
import { StoreShimmer } from './storefront-visuals.jsx';
import { Field } from '../ui/index.jsx';
import { send } from '../../services/api.js';
import { message,useKiosk } from '../../store/kiosk.js';
import { phrase } from '../../utils/kiosk.js';

export function MobileSignIn({registration,locale,onSuccess,children}) {
  const client=useQueryClient();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const t=(en,hi)=>phrase(locale,en,hi);
  async function submit(event) {
    event.preventDefault();
    if(busy)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const version=useKiosk.getState().sessionVersion;
    setBusy(true);setError('');
    try {
      const user=await send(registration?'/customer/register':'/customer/sign-in',values);
      if(version!==useKiosk.getState().sessionVersion){await send('/auth/logout').catch(()=>{});return;}
      useKiosk.getState().authorize(user._id,true);
      client.removeQueries({queryKey:['customer']});
      client.setQueryData(['session','customer'],user);
      triggerHaptic('success');
      message(t('You’re signed in.','आप साइन इन हो गए हैं।'));
      onSuccess?.();
    } catch(failure){
      setError(!registration&&failure.status===404?t('Customer not found. Create a customer account to continue.','ग्राहक नहीं मिला। जारी रखने के लिए खाता बनाएं।'):failure.message);
    }
    finally{setBusy(false);}
  }
  const mobileLabel=t('Mobile number','मोबाइल नंबर');
  return <form className="grid gap-4" onSubmit={submit} aria-busy={busy}>
    <Field placeholder={t("Enter your full name", "अपना पूरा नाम लिखें")} label={<span className="inline-flex items-center gap-1.5"><UserRound size={15}/>{t('Full name','पूरा नाम')}</span>}
      name="name" required minLength={2} maxLength={120} autoComplete="name"/>
    <Field label={<span className="inline-flex items-center gap-1.5"><Phone size={15}/>{mobileLabel}</span>}>
      <div className="flex min-w-0 items-center rounded-xl border border-line bg-card">
        <span className="px-3 text-sm text-muted" aria-hidden="true">+91</span>
        <input placeholder={t("Enter mobile number", "मोबाइल नंबर लिखें")} aria-label={mobileLabel} className="min-h-11 w-full border-0 bg-transparent ps-1" name="phone"
          type="tel" inputMode="tel" autoComplete="tel-national" maxLength={18} required/>
      </div>
    </Field>
    {error&&<p role="alert" className="form-error">{error}</p>}
    <button className="primary w-full" disabled={busy}>
      {busy&&<StoreShimmer className="h-3 w-12 opacity-60"/>}
      {busy ? t('Please wait…','कृपया प्रतीक्षा करें…') : registration ? t('Create account','खाता बनाएं') : t('Sign in','साइन इन')}<ArrowRight size={17}/>
    </button>
    {children}
  </form>;
}
