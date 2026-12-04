import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LoaderCircle, Phone, UserRound } from 'lucide-react';
import { Field } from '../ui/index.jsx';
import { send } from '../../services/api.js';
import { message,useKiosk } from '../../store/kiosk.js';

export function MobileVerification({purpose='login',onSuccess,children}) {
  const client=useQueryClient();
  const [challenge,setChallenge]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const registration=purpose==='register';
  const change=purpose==='change';
  const submit=async event=>{
    event.preventDefault();
    if(busy)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const version=useKiosk.getState().sessionVersion;
    setBusy(true);setError('');
    try {
      if(!challenge){
        const started=await send('/customer/verification/start',{...values,purpose});
        setChallenge({...started,phone:values.phone});
        return;
      }
      const user=await send('/customer/verification/complete',{reference:challenge.reference,secret:challenge.secret,pin:values.pin});
      if(version!==useKiosk.getState().sessionVersion){await send('/auth/logout').catch(()=>{});return;}
      useKiosk.getState().authorize(user._id,true);
      client.setQueryData(['session','customer'],user);
      void client.invalidateQueries({queryKey:['customer']});
      message(change?'Mobile number updated':'You’re signed in.');
      onSuccess?.();
    } catch(failure) {setError(failure.message);}
    finally {setBusy(false);}
  };
  return <form className="grid gap-4" onSubmit={submit}>
    {challenge?<div className="grid gap-3 rounded-xl border border-line bg-soft p-3">
      <p className="text-sm">Show this reference and your phone to the store manager. Enter the code they give you within 10 minutes.</p>
      <strong className="select-all font-mono text-lg tracking-wide" aria-label="Counter verification reference">{challenge.reference}</strong>
      <Field label="Verification code" name="pin" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" minLength={8} maxLength={8} required/>
      <button type="button" className="text-button justify-self-start" disabled={busy} onClick={()=>{setChallenge(null);setError('');}}>Use a different number</button>
    </div>:<>
      {!change&&<Field label={<span className="inline-flex items-center gap-1.5"><UserRound size={15}/>{registration?'Full name':'Name (optional)'}</span>}
        name="name" required={registration} maxLength={120} autoComplete="name"/>}
      <Field label={<span className="inline-flex items-center gap-1.5"><Phone size={15}/>{change?'New mobile number':'Mobile number'}</span>}>
        <div className="flex min-w-0 items-center rounded-xl border border-line bg-card">
          <span className="px-3 text-sm text-muted" aria-hidden="true">+91</span>
          <input aria-label={change?'New mobile number':'Mobile number'} className="min-h-11 w-full border-0 bg-transparent ps-1" name="phone"
            type="tel" inputMode="tel" autoComplete="tel-national" maxLength={18} required/>
        </div>
      </Field>
      <p className="text-sm text-muted">Verify your number in person at the store.</p>
    </>}
    {error&&<p role="alert" className="form-error">{error}</p>}
    <button className="primary w-full" disabled={busy}>
      {busy?<LoaderCircle size={17} className="motion-safe:animate-spin"/>:<ArrowRight size={17}/>}
      {challenge?'Verify and continue':registration?'Create account':'Continue'}
    </button>
    {children}
  </form>;
}
