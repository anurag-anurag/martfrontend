import { useCallback,useEffect,useRef,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion,useReducedMotion } from 'framer-motion';
import { io } from 'socket.io-client';
import { Bell,BellDot,CheckCheck,ClipboardList,CreditCard,Eye,IndianRupee,MessageCircle,Package,Receipt,Settings,SlidersHorizontal } from 'lucide-react';
import { feedbackOf,noticeKinds } from '../../../Shared/feedback.mjs';
import { configureFeedback } from '../../services/feedback.js';
import { price,send } from '../../services/api.js';
import { getBackendOrigin } from '../../services/runtime.js';
import { adminToken, isNativeAdmin } from '../../services/admin-native.js';
import { message } from '../../store/kiosk.js';
import { Dialog,Empty,useAction,useAdmin,Select } from '../ui/index.jsx';
import { Data,timestamp,useCompactAdmin } from './shared.jsx';

const signals={'new-sale':'billing','shopping-request':'shopping-request','low-stock':'low-stock','out-of-stock':'out-of-stock','mrp-updated':'information','product-added':'product-added',
  'whatsapp-delivery':'information','generation-ready':'success','generation-failed':'warning','offer-expiring':'warning',expiring:'warning',expired:'critical',system:'critical'};
const destination=item=>item.requestCode?{label:'View Request',to:'/admin/requests?reference='+item.requestCode}:
  item.invoiceNumber?{label:'View invoice',to:'/admin/sales?invoice='+encodeURIComponent(item.invoiceNumber)}:
  item.productId?{label:item.kind.startsWith('generation')?'Review generation':(item.kind.endsWith('stock')||item.kind==='mrp-updated')?'View inventory':'View product',
    to:item.kind.startsWith('generation')?'/admin/generation?product='+item.productId:(item.kind.endsWith('stock')||item.kind==='mrp-updated')?'/admin/inventory?product='+item.productId:'/admin/products?product='+item.productId}:null;
const openPOS=item=>item.requestCode?{label:'Open in POS',to:'/admin/pos?reference='+item.requestCode}:null;
const icons={'new-sale':CreditCard,'shopping-request':ClipboardList,'low-stock':Package,'out-of-stock':Package,'product-added':Package,'mrp-updated':IndianRupee,'whatsapp-delivery':MessageCircle};
function relative(value) {
  const minutes=Math.floor((Date.now()-Date.parse(value))/60000);
  if(minutes<1)return 'Just now';
  const [unit,n]=minutes<60?['minute',minutes]:minutes<1440?['hour',Math.floor(minutes/60)]:['day',Math.floor(minutes/1440)];
  if(!Number.isFinite(minutes))return '';
  return new Intl.RelativeTimeFormat('en',{style:'short',numeric:'auto'}).format(-n,unit);
}
const noticeModule = {
  'new-sale': 'pos',
  'shopping-request': 'requests',
  'low-stock': 'inventory',
  'out-of-stock': 'inventory',
  'mrp-updated': 'inventory',
  'whatsapp-delivery': 'revenue',
  'product-added': 'products',
  'product-updated': 'products',
  'generation-ready': 'products',
  'generation-failed': 'products',
  'offer-expiring': 'products',
  expiring: 'inventory',
  expired: 'inventory',
  system: 'settings',
};
const dayBucket = (value) => {
  if (!value) return 'Earlier';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'Earlier';
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const itemDay = fmt.format(dt);
  const now = new Date();
  const todayStr = fmt.format(now);
  if (itemDay === todayStr) return 'Today';
  const yestStr = fmt.format(new Date(now.getTime() - 86400000));
  if (itemDay === yestStr) return 'Yesterday';
  return 'Earlier';
};
const groupNotices = (items) => {
  const buckets = new Map([['Today', []], ['Yesterday', []], ['Earlier', []]]);
  for (const item of items) {
    buckets.get(dayBucket(item.createdAt)).push(item);
  }
  return [...buckets.entries()].filter(([, list]) => list.length > 0);
};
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
  if(item.kind==='product-added'&&item.productId)return {title:item.title,subject:item.message};
  return {title:item.title,detail:item.message===item.title?'':item.message};
}

export function Notifications({user,store,pages}) {
  const client=useQueryClient(),action=useAction();
  const native=isNativeAdmin();
  const reduced=useReducedMotion();
  const [open,setOpen]=useState(false),[kind,setKind]=useState(''),[unreadOnly,setUnreadOnly]=useState(false);
  const query=useAdmin('notifications','/admin/notifications',true,15000);
  const seen=useRef(new Set()),prefs=useRef(null),access=useRef(pages),previousInbox=useRef(null);
  useEffect(()=>{
    prefs.current=feedbackOf(store.notificationDefaults,user.notifications);
    access.current=pages;
    configureFeedback('staff',store.notificationDefaults,user.notifications);
  },[store.notificationDefaults,user.notifications,pages]);
  const permitted=useCallback((link,paths)=>link&&paths.includes(link.to.split('?')[0].slice('/admin/'.length))?link:null,[]);
  const toastNotice=useCallback(item=>{
    const id=item.id||item._id;
    if(!id||seen.current.has(id)||prefs.current?.enabled===false||prefs.current?.muted.includes(item.kind))return;
    if(seen.current.size>=160)seen.current.delete(seen.current.values().next().value);
    seen.current.add(id);
    const customer=item.customerName||item.message;
    const text=item.kind==='shopping-request'
      ?customer?customer+' submitted a shopping request':item.title
      :[item.title,item.message===item.title?'':item.message].filter(Boolean).join(' · ');
    message(text,signals[item.kind]||(item.severity==='warning'?'warning':'information'),{key:id,priority:item.severity,
      desktop:['critical','warning'].includes(item.severity)||item.kind==='shopping-request',action:permitted(destination(item),access.current),extraAction:permitted(openPOS(item),access.current)});
  },[permitted]);
  useEffect(()=>{
    const socket=native ? io(getBackendOrigin(), { auth: callback => {
      void adminToken().then(token=>callback({token})).catch(()=>callback({}));
    } }) : io();
    const refresh=()=>void client.invalidateQueries({queryKey:['admin','notifications']});
    const refreshInventory=()=>{
      for(const key of ['inventory','stock-products','inventory-selected-product'])void client.invalidateQueries({queryKey:['admin',key]});
    };
    const resume=event=>{
      if (!(event.detail?.active||event.detail?.online)) return;
      if (!socket.active) socket.connect();
      refresh();
    };
    if(native) {
      window.addEventListener('smartmart-app-state',resume);
      window.addEventListener('smartmart-network-change',resume);
    }
    socket.on('connect',()=>{refresh();refreshInventory();});
    socket.on('inventory:changed',refreshInventory);
    socket.on('invoice:delivery',()=>{
      for(const key of ['sales','receipt','whatsapp-availability','whatsapp-billing'])void client.invalidateQueries({queryKey:['admin',key]});
    });
    socket.on('notification',item=>{
      refresh();
      if(item.kind==='shopping-request')void client.invalidateQueries({queryKey:['admin','requests']});
      if(item.kind==='new-sale')void client.invalidateQueries({queryKey:['admin','overview']});
      if(item.kind==='product-added')void client.invalidateQueries({queryKey:['admin','products']});
      if(item.kind==='low-stock'||item.kind==='out-of-stock'||item.kind==='stock-adjustment')void client.invalidateQueries({queryKey:['admin','inventory']});
      toastNotice(item);
    });
    return ()=>{
      socket.disconnect();
      window.removeEventListener('smartmart-app-state',resume);
      window.removeEventListener('smartmart-network-change',resume);
    };
  },[client,native,toastNotice,user._id]);
  useEffect(()=>{
    if(!native||!query.data?.items)return;
    const previous=previousInbox.current;
    previousInbox.current=new Set(query.data.items.map(item=>item._id));
    if(!previous)return;
    const added=query.data.items.filter(item=>item.kind==='product-added'&&!item.read&&!previous.has(item._id));
    if(!added.length)return;
    void client.invalidateQueries({queryKey:['admin','products']});
    added.forEach(toastNotice);
  },[client,native,query.data,toastNotice]);
  const mark=id=>action(()=>send('/admin/notifications/read',id?{id}:{}),null).catch(()=>{});
  const compactAdmin = useCompactAdmin();
  return <div className="notice-wrap">
    <button className="icon-button notice-button" aria-expanded={open} aria-label={'Notifications'+(query.data?.unread?' '+query.data.unread+' unread':'')} onClick={()=>setOpen(!open)}>
      <motion.span key={query.data?.unread||0} animate={!reduced&&query.data?.unread?{rotate:[0,-8,8,0]}:{rotate:0}} transition={{duration:.3}}><Bell size={20}/></motion.span>
      {query.data?.unread>0&&<b>{Math.min(99,query.data.unread)}</b>}
    </button>
    {open&&<Dialog drawer={!compactAdmin} fullscreenMobile={compactAdmin} backLabel="Back" fixedHeader className={compactAdmin?'admin-sheet notice-sheet adm-android-notices':'notice-panel'} title="Notifications" subtitle={compactAdmin?(query.data?.unread>0?`${query.data.unread} unread`:'All caught up'):undefined}
      actions={<div className="notice-header-icons">
        <button type="button" className={'icon-button notice-icon-toggle'+(unreadOnly?' active':'')} aria-pressed={unreadOnly} aria-label="Unread only" title="Unread only" onClick={()=>setUnreadOnly(!unreadOnly)}><BellDot size={17}/></button>
        {query.data?.unread>0&&<button type="button" className="icon-button notice-icon-read" aria-label="Mark All as Read" title="Mark All as Read" onClick={()=>mark()}><CheckCheck size={17}/></button>}
        <Link className="icon-button" aria-label="Preferences" title="Preferences" to="/admin/settings/customer-experience?section=notifications" onClick={()=>setOpen(false)}><Settings size={17}/></Link>
      </div>}
      onClose={()=>setOpen(false)}>
      {compactAdmin ? (
        <div className="adm-notice-chips" role="group" aria-label="Filter notifications">
          <button type="button" className="adm-chip" aria-pressed={!kind && !unreadOnly} onClick={()=>{setKind('');setUnreadOnly(false);}}>All</button>
          <button type="button" className="adm-chip" aria-pressed={unreadOnly && !kind} onClick={()=>{setKind('');setUnreadOnly(v=>!v);}}>Unread{query.data?.unread>0?` (${query.data.unread})`:''}</button>
          {noticeKinds.map(key=>(
            <button key={key} type="button" className="adm-chip capitalize" aria-pressed={kind===key} onClick={()=>{setKind(prev=>prev===key?'':key);}}>
              {key.replaceAll('-',' ')}
            </button>
          ))}
        </div>
      ) : (
        <div className="notice-filters">
          <div className="notice-select-wrap">
            <SlidersHorizontal size={15} className="shrink-0 text-muted" aria-hidden="true"/>
            <Select aria-label="Alert category" value={kind} onChange={e=>setKind(e.target.value)}><option value="">All alerts</option>
              {noticeKinds.map(key=><option value={key} key={key}>{key.replaceAll('-',' ')}</option>)}</Select>
          </div>
        </div>
      )}
      <Data query={query} loading="notices">{data=>{
        const items=data.items.filter(item=>(!kind||item.kind===kind)&&(!unreadOnly||!item.read));
        if(!items.length) return <Empty title={kind||unreadOnly?'No matching notifications':"You're all caught up"}/>;
        if (compactAdmin) {
          const groups = groupNotices(items);
          return <div className="adm-notice-groups">{groups.map(([bucket, list]) => (
            <section key={bucket} className="adm-notice-group">
              <h3 className="adm-notice-day">{bucket}</h3>
              <ul className="adm-notice-stack">{list.map(item => {
                const related = permitted(destination(item), pages), pos = permitted(openPOS(item), pages), Icon = icons[item.kind] || Bell;
                const copy = compactNotice(item, store.currency);
                const follow = () => { if (!item.read) void mark(item._id); setOpen(false); };
                const mod = noticeModule[item.kind] || 'settings';
                return <li key={item._id} className="adm-notice-item" data-unread={!item.read || undefined} data-module={mod}>
                  <span className="adm-notice-badge" data-module={mod} aria-hidden="true"><Icon size={18} strokeWidth={2.05} /></span>
                  <div className="adm-notice-content">
                    <div className="adm-notice-top">
                      <strong>{copy.title}</strong>
                      <span className="adm-notice-meta">
                        <time dateTime={item.createdAt} title={timestamp(item.createdAt)}>{relative(item.createdAt)}</time>
                        {!item.read && <span className="adm-notice-unread-dot" aria-label="Unread" />}
                      </span>
                    </div>
                    {(copy.subject || copy.amount) && (
                      <div className="adm-notice-subject-row">
                        {copy.subject && <span>{copy.subject}</span>}
                        {copy.amount && <strong className="adm-notice-amount">{copy.amount}</strong>}
                      </div>
                    )}
                    {copy.detail && <p className="adm-notice-detail">{copy.detail}</p>}
                    {item.maskedMobile && <small className="adm-notice-sub">{item.maskedMobile}{item.resolvedAt ? ' · Resolved' : ''}</small>}
                    {(related || pos || !item.read) && (
                      <div className="adm-notice-actions">
                        {related && <Link className="adm-notice-pill" to={related.to} onClick={follow}><Eye size={14} />{related.label}</Link>}
                        {pos && <Link className="adm-notice-pill adm-notice-pill-primary" to={pos.to} onClick={follow}><Receipt size={14} />{pos.label}</Link>}
                        {!item.read && (
                          <button type="button" className="adm-notice-mark" aria-label="Mark as Read" onClick={() => mark(item._id)}>
                            <CheckCheck size={15} /><span>Read</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>;
              })}</ul>
            </section>
          ))}</div>;
        }
        return <ul className="grid gap-2">{items.map(item=>{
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
        })}</ul>;
      }}</Data>
    </Dialog>}
  </div>;
}

