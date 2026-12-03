import { useEffect,useRef,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { io } from 'socket.io-client';
import { Bell,Check,ClipboardList,CreditCard,MessageCircle,Package } from 'lucide-react';
import { feedbackOf,noticeKinds } from '../../../Shared/feedback.mjs';
import { configureFeedback } from '../../services/feedback.js';
import { price,send } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { Dialog,Empty,useAction,useAdmin } from '../ui/index.jsx';
import { Data,timestamp } from './shared.jsx';

const signals={'new-sale':'billing','shopping-request':'shopping-request','low-stock':'low-stock','out-of-stock':'out-of-stock',
  'whatsapp-delivery':'information','generation-ready':'success','generation-failed':'warning','offer-expiring':'warning',expiring:'warning',expired:'critical',system:'critical'};
const destination=item=>item.requestCode?{label:'View Request',to:'/admin/requests?reference='+item.requestCode}:
  item.invoiceNumber?{label:'View invoice',to:'/admin/sales?invoice='+encodeURIComponent(item.invoiceNumber)}:
  item.productId?{label:item.kind.startsWith('generation')?'Review generation':item.kind.endsWith('stock')?'View inventory':'View product',
    to:item.kind.startsWith('generation')?'/admin/generation?product='+item.productId:item.kind.endsWith('stock')?'/admin/inventory?product='+item.productId:'/admin/products?product='+item.productId}:null;
const openPOS=item=>item.requestCode?{label:'Open in POS',to:'/admin/pos?reference='+item.requestCode}:null;
const icons={'new-sale':CreditCard,'shopping-request':ClipboardList,'low-stock':Package,'out-of-stock':Package,'whatsapp-delivery':MessageCircle};
function relative(value) {
  const minutes=Math.floor((Date.now()-Date.parse(value))/60000);
  if(minutes<1)return 'Just now';
  const [unit,n]=minutes<60?['minute',minutes]:minutes<1440?['hour',Math.floor(minutes/60)]:['day',Math.floor(minutes/1440)];
  return new Intl.RelativeTimeFormat('en',{numeric:'auto'}).format(-n,unit);
}
function noticeText(item,currency) {
  if(item.kind!=='shopping-request')return item.message;
  const count=item.productCount??0;
  const amount=item.estimatedTotal!==undefined?' worth '+price(item.estimatedTotal,currency):'';
  return (item.customerName||'Guest Customer')+' submitted a shopping request for '+count+(count===1?' product':' products')+amount+'.';
}

export function Notifications({user,store}) {
  const client=useQueryClient(),action=useAction();
  const [open,setOpen]=useState(false),[kind,setKind]=useState(''),[unreadOnly,setUnreadOnly]=useState(false);
  const query=useAdmin('notifications','/admin/notifications',true,15000);
  const seen=useRef(new Set()),prefs=useRef(null),currency=useRef(store.currency);
  useEffect(()=>{
    prefs.current=feedbackOf(store.notificationDefaults,user.notifications);
    currency.current=store.currency;
    configureFeedback('staff',store.notificationDefaults,user.notifications);
  },[store.notificationDefaults,user.notifications,store.currency]);
  useEffect(()=>{
    const socket=io();
    const refresh=()=>void client.invalidateQueries({queryKey:['admin','notifications']});
    socket.on('connect',refresh);
    socket.on('invoice:delivery',()=>{
      for(const key of ['sales','receipt','whatsapp-availability','whatsapp-billing'])void client.invalidateQueries({queryKey:['admin',key]});
    });
    socket.on('notification',item=>{
      refresh();
      if(item.kind==='shopping-request')void client.invalidateQueries({queryKey:['admin','requests']});
      if(item.kind==='new-sale')void client.invalidateQueries({queryKey:['admin','overview']});
      if(item.kind==='low-stock'||item.kind==='out-of-stock'||item.kind==='stock-adjustment')void client.invalidateQueries({queryKey:['admin','inventory']});
      if(!item.id||seen.current.has(item.id)||prefs.current?.enabled===false||prefs.current?.muted.includes(item.kind))return;
      if(seen.current.size>=160)seen.current.delete(seen.current.values().next().value);
      seen.current.add(item.id);
      const text=item.kind==='shopping-request'?noticeText(item,currency.current)+' Reference '+item.requestCode:item.title+' · '+item.message;
      message(text,signals[item.kind]||(item.severity==='warning'?'warning':'information'),{key:item.id,priority:item.severity,
        desktop:['critical','warning'].includes(item.severity)||item.kind==='shopping-request',action:destination(item),extraAction:openPOS(item)});
    });
    return ()=>socket.disconnect();
  },[client,user._id]);
  const mark=id=>action(()=>send('/admin/notifications/read',id?{id}:{}),null).catch(()=>{});
  return <div className="notice-wrap">
    <button className="icon-button notice-button" aria-expanded={open} aria-label={'Notifications'+(query.data?.unread?' '+query.data.unread+' unread':'')} onClick={()=>setOpen(!open)}>
      <motion.span key={query.data?.unread||0} animate={query.data?.unread?{rotate:[0,-12,12,0]}:{rotate:0}} transition={{duration:.35}}><Bell size={20}/></motion.span>
      {query.data?.unread>0&&<b>{Math.min(99,query.data.unread)}</b>}
    </button>
    {open&&<Dialog drawer title="Notification center" onClose={()=>setOpen(false)}>
      <div className="grid gap-3">
        <div className="flex flex-wrap justify-between gap-2"><Link className="secondary" to="/admin/settings/customer-experience?section=notifications" onClick={()=>setOpen(false)}>Preferences</Link>
          {query.data?.unread>0&&<button className="text-button" onClick={()=>mark()}>Mark All as Read</button>}</div>
        <label className="grid gap-1 text-sm">Alert category<select value={kind} onChange={e=>setKind(e.target.value)}><option value="">All alerts</option>
          {noticeKinds.map(key=><option value={key} key={key}>{key.replaceAll('-',' ')}</option>)}</select></label>
        <label className="text-sm"><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/> Unread only</label>
      </div>
      <Data query={query}>{data=>{
        const items=data.items.filter(item=>(!kind||item.kind===kind)&&(!unreadOnly||!item.read));
        return items.length?<ul className="grid gap-2">{items.map(item=>{
          const related=destination(item),pos=openPOS(item),Icon=icons[item.kind]||Bell;
          return <motion.li initial={{opacity:0,y:4}} animate={{opacity:1,y:0}} className={'rounded-xl border border-line p-3 '+(!item.read?'bg-tint':'bg-card')} key={item._id}>
            <div className="flex items-start justify-between gap-2"><strong className="flex min-w-0 items-center gap-2"><Icon size={17} className="shrink-0 text-accent"/>{item.title}</strong><span className="status">{item.read?'Read':'Unread'}</span></div>
            {item.customerName&&<p className="mt-1 font-semibold">{item.customerName}</p>}
            <p className="mt-1 text-sm">{noticeText(item,store.currency)}</p>
            {item.requestCode&&<p className="mt-1 break-words text-xs text-muted">{item.customerKind==='registered'?'Registered customer':'Guest customer'}{item.maskedMobile?' · '+item.maskedMobile:''} · Reference {item.requestCode}</p>}
            <p className="mt-1 text-xs text-muted"><time dateTime={item.createdAt} title={timestamp(item.createdAt)}>{relative(item.createdAt)}</time>{item.resolvedAt?' · Resolved':''}</p>
            <div className="flex flex-wrap gap-x-3">{related&&<Link className="text-button" to={related.to} onClick={()=>{void mark(item._id);setOpen(false);}}>{related.label}</Link>}
              {pos&&<Link className="text-button" to={pos.to} onClick={()=>{void mark(item._id);setOpen(false);}}>{pos.label}</Link>}
              {!item.read&&<button className="text-button" onClick={()=>mark(item._id)}><Check size={14}/>Mark as Read</button>}</div>
          </motion.li>;
        })}</ul>:<Empty title="No matching notifications"/>;
      }}</Data>
    </Dialog>}
  </div>;
}
