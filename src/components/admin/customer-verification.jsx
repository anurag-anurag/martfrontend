import { useState } from 'react';
import { Dialog,Field } from '../ui/index.jsx';
import { send } from '../../services/api.js';

export function ApproveMobile({customer,onClose}) {
  const [pin,setPin]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  return <Dialog title="Verify customer mobile" fixedHeader className="admin-sheet" onClose={onClose}>
    {pin?<div className="grid gap-3">
      <p className="text-sm">Give this one-time code to the customer beside you.</p>
      <strong className="select-all font-mono text-3xl tracking-widest" aria-label="One-time customer code">{pin}</strong>
      <button type="button" className="primary justify-self-end" onClick={onClose}>Done</button>
    </div>:<form className="grid gap-3" onSubmit={async event=>{
      event.preventDefault();
      if(busy)return;
      const {reference,phone}=Object.fromEntries(new FormData(event.currentTarget));
      setBusy(true);setError('');
      try {const result=await send('/admin/customer-verification/approve',{reference,phone,customer:customer?._id});setPin(result.pin);}
      catch(failure){setError(failure.message);}
      finally{setBusy(false);}
    }}>
      <p className="text-sm">Call the entered number from the store and confirm the handset in front of you receives the call. Link purchases to an existing record only after independently confirming it belongs to this customer.</p>
      {customer&&<p className="text-sm font-semibold">Selected customer · {customer.name}</p>}
      <Field label="Counter verification reference" name="reference" required autoCapitalize="characters" minLength={12} maxLength={12} autoComplete="off"/>
      <Field label="Customer mobile number" name="phone" type="tel" inputMode="tel" required defaultValue={customer?.phone}/>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" required/>I checked the handset in person.</label>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>{busy?'Approving…':'Issue verification code'}</button>
    </form>}
  </Dialog>;
}
