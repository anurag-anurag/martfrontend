import { useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Receipt,UserRound } from 'lucide-react';
import { BrandLogo,Dialog,Failure,Field,Skeleton } from '../ui/index.jsx';
import { api,send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { MobileVerification } from './mobile-verification.jsx';

export function CustomerAccount({ customer,settings,onClose,onLogout,onBills,onVerify }) {
  const client=useQueryClient();
  const [changing,setChanging]=useState(false);
  const account=useQuery({queryKey:['customer','account',customer._id],queryFn:({signal})=>api('/customer/account',{signal})});
  return <Dialog drawer title={changing?'Change mobile number':customer.name} onClose={changing?()=>setChanging(false):onClose}>
    {changing?<MobileVerification purpose="change" onSuccess={()=>{setChanging(false);void account.refetch();}}/>:<>
      <BrandLogo name={settings.name} logo={settings.logo} variant="small"/>
      {account.isPending?<Skeleton count={1}/>:account.isError?<Failure query={account}/>:<form className="grid gap-3" onSubmit={async event=>{
        event.preventDefault();
        try {
          const data=Object.fromEntries(new FormData(event.currentTarget));
          await send('/customer/account',data,'PUT');
          client.setQueryData(['session','customer'],{...customer,name:data.name.trim()});
          await account.refetch();
          message('Profile updated');
        } catch(error){message(error.message,'error');}
      }}>
        <Field key={account.data.name} label="Full name" name="name" maxLength={180} required defaultValue={account.data.name}/>
        {account.data.phone&&<p className="text-sm text-muted">Mobile · {account.data.phone}</p>}
        <button className="secondary">Save profile</button>
      </form>}
      <div className="grid gap-2">
        <button type="button" className="secondary" onClick={onBills}><Receipt size={17}/>My Bills</button>
        {account.data?.mobileVerified?<button type="button" className="secondary" onClick={()=>setChanging(true)}>Change mobile number</button>
          :<button type="button" className="secondary" onClick={onVerify}><UserRound size={17}/>Verify mobile for saved bills</button>}
        <button type="button" className="primary w-full" onClick={onLogout}>Sign out and clear session</button>
      </div>
    </>}
  </Dialog>;
}
