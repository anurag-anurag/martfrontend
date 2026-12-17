import { useQuery,useQueryClient } from '@tanstack/react-query';
import { LogOut, Phone, Receipt, UserRound } from 'lucide-react';
import { BrandLogo,Dialog,Failure,Field } from '../ui/index.jsx';
import { StoreSkeleton } from './storefront-visuals.jsx';
import { api,send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';

export function CustomerAccount({ customer,settings,onClose,onLogout,onBills }) {
  const client=useQueryClient();
  const account=useQuery({queryKey:['customer','account',customer._id,!!customer.shoppingOnly],queryFn:({signal})=>api('/customer/account',{signal})});
  const phoneText=account.data?.phone||customer.phone||'';
  return <Dialog drawer fullscreenMobile backLabel="Back" title="My Profile" subtitle={phoneText || settings.name} onClose={onClose}>
      <div className="grid gap-3 rounded-2xl border border-line bg-soft/65 p-3.5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-accent">
            <UserRound size={20}/>
          </span>
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-base font-bold text-ink">{account.data?.name||customer.name}</strong>
            {phoneText&&<span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted"><Phone size={12} className="shrink-0 text-accent"/>{phoneText}</span>}
          </div>
        </div>
        <div className="border-t border-line/70 pt-2.5">
          <BrandLogo name={settings.name} logo={settings.logo} variant="small"/>
        </div>
      </div>
      {account.isPending?<StoreSkeleton type="profile" count={1} label="Loading your profile…"/>:account.isError?<Failure query={account}/>:customer.shoppingOnly?null:
        <form className="grid gap-3 rounded-2xl border border-line bg-card/50 p-3.5" onSubmit={async event=>{
        event.preventDefault();
        try {
          const data=Object.fromEntries(new FormData(event.currentTarget));
          await send('/customer/account',data,'PUT');
          client.setQueryData(['session','customer'],{...customer,name:data.name.trim()});
          await account.refetch();
          message('Profile updated');
        } catch(error){message(error.message,'error');}
      }}>
        <Field placeholder="Enter your full name" key={account.data.name} label="Full name" name="name" maxLength={180} required defaultValue={account.data.name}/>
        <button className="secondary">Save profile</button>
      </form>}
      <div className="grid gap-2.5 pt-1">
        <button type="button" className="secondary w-full justify-center" onClick={onBills}><Receipt size={17}/>My Bills</button>
        <button type="button" className="primary w-full justify-center" onClick={onLogout}><LogOut size={17}/>Log out</button>
      </div>
  </Dialog>;
}
