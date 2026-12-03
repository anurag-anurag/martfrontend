import { useEffect,useRef,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion,useReducedMotion } from 'framer-motion';
import { io } from 'socket.io-client';
import { Bell,CheckCheck,ClipboardList,CreditCard,Eye,MessageCircle,Package,Receipt,Settings } from 'lucide-react';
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
  if(!Number.isFinite(minutes))return '';
  return new Intl.RelativeTimeFormat('en',{style:'short',numeric:'auto'}).format(-n,unit);
}
function compactNotice(item,currency) {
  if(item.kind==='shopping-request') {
    const count=item.productCount;
    const subject=item.customerName||item.message||'Guest customer';
    const kind=item.customerKind==='registered'?'Registered customer':item.customerKind==='guest'?'Guest customer':'';
    return {
      title:item.title,
      subject,
      detail:[count!=null&&count+(count===1?' product':' products'),subject.toLowerCase()===kind.toLowerCase()?'':kind].filter(Boolean).join(' · '),
      amount:item.estimatedTotal==null?'':price(item.estimatedTotal,currency),
    };
  }
  const parts=item.message?.split(' · ')||[];
  if((item.kind==='low-stock'||item.kind==='out-of-stock')&&parts.length===2){
    return {title:item.title,subject:parts[0],detail:parts[1]+' available'};
  }
  if(item.kind==='new-sale'&&parts.length===4&&parts[3]===item.invoiceNumber){
    return {title:item.title,subject:parts[0],detail:parts[2],amount:parts[1]};
  }
  if(item.kind==='whatsapp-delivery'&&parts.length===3&&parts[1]===item.invoiceNumber&&item.title?.toLowerCase().endsWith(' '+parts[2].toLowerCase())){
    return {title:parts[2]==='failed'?'Invoice delivery failed':item.title,subject:parts[0],detail:item.invoiceNumber};
  }
  return {title:item.title,detail:item.message===item.title?'':item.message};
}

export function Notifications({user,store,pages}) {
  const client=useQueryClient(),action=useAction();
  const reduced=useReducedMotion();
  const [open,setOpen]=useState(false),[kind,setKind]=useState(''),[unreadOnly,setUnreadOnly]=useState(false);
  const query=useAdmin('notifications','/admin/notifications',true,15000);
  const seen=useRef(new Set()),prefs=useRef(null),access=useRef(pages);
  useEffect(()=>{
    prefs.current=feedbackOf(store.notificationDefaults,user.notifications);
    access.current=pages;
    configureFeedback('staff',store.notificationDefaults,user.notifications);
  },[store.notificationDefaults,user.notifications,pages]);
  const permitted=(link,paths)=>link&&paths.includes(link.to.split('?')[0].slice('/admin/'.length))?link:null;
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
      const customer=item.customerName||item.message;
      const text=item.kind==='shopping-request'
        ?customer?customer+' submitted a shopping request':item.title
        :[item.title,item.message===item.title?'':item.message].filter(Boolean).join(' · ');
      message(text,signals[item.kind]||(item.severity==='warning'?'warning':'information'),{key:item.id,priority:item.severity,
        desktop:['critical','warning'].includes(item.severity)||item.kind==='shopping-request',action:permitted(destination(item),access.current),extraAction:permitted(openPOS(item),access.current)});
    });
    return ()=>socket.disconnect();
  },[client,user._id]);
  const mark=id=>action(()=>send('/admin/notifications/read',id?{id}:{}),null).catch(()=>{});
  return <div className="notice-wrap">
    <button className="icon-button notice-button" aria-expanded={open} aria-label={'Notifications'+(query.data?.unread?' '+query.data.unread+' unread':'')} onClick={()=>setOpen(!open)}>
      <motion.span key={query.data?.unread||0} animate={!reduced&&query.data?.unread?{rotate:[0,-8,8,0]}:{rotate:0}} transition={{duration:.3}}><Bell size={20}/></motion.span>
      {query.data?.unread>0&&<b>{Math.min(99,query.data.unread)}</b>}
    </button>
    {open&&<Dialog drawer fixedHeader className="admin-sheet notice-sheet" title="Notification center" onClose={()=>setOpen(false)}>
      <div className="notice-filters">
        <select aria-label="Alert category" value={kind} onChange={e=>setKind(e.target.value)}><option value="">All alerts</option>
          {noticeKinds.map(key=><option value={key} key={key}>{key.replaceAll('-',' ')}</option>)}</select>
        <label className="notice-unread"><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/> Unread only</label>
        <div className="notice-tools"><Link className="secondary" to="/admin/settings/customer-experience?section=notifications" onClick={()=>setOpen(false)}><Settings size={15}/>Preferences</Link>
          {query.data?.unread>0&&<button className="text-button" onClick={()=>mark()}><CheckCheck size={17}/>Mark All as Read</button>}</div>
      </div>
      <Data query={query}>{data=>{
        const items=data.items.filter(item=>(!kind||item.kind===kind)&&(!unreadOnly||!item.read));
        return items.length?<ul className="grid gap-2">{items.map(item=>{
          const related=permitted(destination(item),pages),pos=permitted(openPOS(item),pages),Icon=icons[item.kind]||Bell;
          const copy=compactNotice(item,store.currency);
          const follow=()=>{if(!item.read)void mark(item._id);setOpen(false);};
          const check=!item.read&&<button className="icon-button" aria-label="Mark as Read" title="Mark as Read" onClick={()=>mark(item._id)}><CheckCheck size={18}/></button>;
          return <motion.li initial={reduced?false:{opacity:0,y:4}} animate={{opacity:1,y:0}} className="notice-card" data-unread={!item.read||undefined} key={item._id}>
            <div className="notice-card-head"><span className="admin-action-icon"><Icon size={17}/></span><strong>{copy.title}</strong>{!item.read&&<span className="notice-dot" role="img" aria-label="Unread"/>}{!related&&!pos&&check}</div>
            <div className="notice-card-body">
              {copy.subject&&<strong>{copy.subject}</strong>}{copy.amount&&<strong className="notice-amount">{copy.amount}</strong>}
              {copy.detail&&<p>{copy.detail}</p>}
              <small>{item.maskedMobile&&item.maskedMobile+' · '}<time dateTime={item.createdAt} title={timestamp(item.createdAt)}>{relative(item.createdAt)}</time>{item.resolvedAt?' · Resolved':''}</small>
              {item.requestCode&&!related&&<details><summary>Reference number</summary><span>{item.requestCode}</span></details>}
            </div>
            {(related||pos)&&<div className="notice-actions">
              {related&&<Link className="secondary" to={related.to} onClick={follow}><Eye size={15}/>{related.label}</Link>}
              {pos&&<Link className="primary" to={pos.to} onClick={follow}><Receipt size={16}/>{pos.label}</Link>}
              {check}
            </div>}
          </motion.li>;
        })}</ul>:<Empty title={kind||unreadOnly?'No matching notifications':"You're all caught up"}/>;
      }}</Data>
    </Dialog>}
  </div>;
}
