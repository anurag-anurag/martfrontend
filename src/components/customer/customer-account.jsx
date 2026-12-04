import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { BrandLogo,Dialog,Failure,Field,Skeleton } from '../ui/index.jsx';
import { api,send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';

export function CustomerAccount({ customer,settings,onClose,onLogout,onBills }) {
  const client=useQueryClient();
  const account=useQuery({queryKey:['customer','account',customer._id,!!customer.shoppingOnly],queryFn:({signal})=>api('/customer/account',{signal})});
  return <Dialog drawer title={customer.name} onClose={onClose}>
      <BrandLogo name={settings.name} logo={settings.logo} variant="small"/>
      {account.isPending?<Skeleton count={1}/>:account.isError?<Failure query={account}/>:customer.shoppingOnly?
        <p className="text-sm text-muted">Mobile · {account.data.phone}</p>:<form className="grid gap-3" onSubmit={async event=>{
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
        <button type="button" className="primary w-full" onClick={onLogout}>Sign out and clear session</button>
      </div>
  </Dialog>;
}
