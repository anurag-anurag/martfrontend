import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Dialog,Failure,Field,Skeleton } from '../ui/index.jsx';
import { api,price,send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';

export function CustomerAccount({ customer,onClose,onLogout,shopping=true }) {
  const client = useQueryClient();
  const account = useQuery({queryKey:['customer','account',customer._id],queryFn:() => api('/customer/account')});
  return <Dialog drawer title={customer.name} onClose={onClose}>
    {account.isPending ? <Skeleton count={1}/> : account.isError ? <Failure query={account}/> : <div className="grid gap-5">
      <form className="grid gap-3" onSubmit={async event => {
        event.preventDefault();
        try {
          const data = Object.fromEntries(new FormData(event.currentTarget));
          await send('/customer/account',data,'PUT');
          client.setQueryData(['session','customer'],{...customer,name:data.name.trim()});
          await account.refetch();
          message('Profile updated');
        } catch (error) {message(error.message,'error');}
      }}>
        <p className="text-sm text-muted">{account.data.email}</p>
        <Field label="Name" name="name" maxLength={180} required defaultValue={account.data.name}/>
        <Field label="Phone" name="phone" maxLength={30} defaultValue={account.data.phone}/>
        <button className="secondary">Save profile</button>
      </form>
      {shopping&&<section className="grid gap-2"><h3>Purchase history</h3>
        {!account.data.sales.length ? <p className="text-sm text-muted">Purchases linked to your account will appear here.</p> : account.data.sales.map(sale => <details className="rounded-xl border border-line p-3 text-sm" key={sale._id}><summary className="cursor-pointer">{sale.number} · {price(sale.total,sale.invoice.currency)}</summary><ul className="mt-2 space-y-1">{sale.items.map((item,i) => <li key={i}>{item.name} · {item.quantity / 1000} {item.unit}</li>)}</ul></details>)}
      </section>}
    </div>}
    <button className="primary w-full" onClick={onLogout}>Sign out and clear session</button>
  </Dialog>;
}
