import { cloneElement, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence,motion } from 'framer-motion';
import { Link,useLocation } from 'react-router-dom';
import { AlertCircle,Check,CircleAlert,Info, ChevronLeft, ChevronRight, PackageOpen, X } from 'lucide-react';
import { useMessages } from '../../store/kiosk.js';
import { defaultSettings } from '../../hooks/retail.js';

export function BrandLogo({ name = defaultSettings.name,logo,variant='navbar',print=false }) {
  const sun='/media/surya-sun.svg';
  const custom=logo&&logo!==sun&&logo!=='/media/surya-store-badge.png'&&logo!=='/startup/store.svg';
  const compact=variant==='symbol';
  return <span className={'brand '+(variant==='small'||compact?'brand-small':'')+(variant==='full'?' brand-full':'')}>
    <span className="brand-mark" data-store-badge="">
      {print||custom?<img src={print?'/media/surya-sun-print.svg':logo} alt={compact?name:''}/>
        :<span className="golden-sun"><img src="/media/golden-surya.webp" alt={compact?name:''} width="1536" height="1024"/></span>}
    </span>{!compact&&<span className={custom||print?undefined:'golden-brand-name'}>{name}</span>}
  </span>;
}

export function Brand({small,...props}) {
  return <BrandLogo variant={small?'small':'navbar'} {...props}/>;
}
export function Toasts() {
  const { items,remove } = useMessages();
  const staff=useLocation().pathname.startsWith('/admin');
  const [dialog,setDialog]=useState(null);
  const showing=items.length>0;
  useEffect(()=>{
    if(!showing)return;
    const update=()=>setDialog(Array.from(document.querySelectorAll('dialog[open]')).at(-1)||null);
    const observer=new MutationObserver(update);
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    update();
    return ()=>observer.disconnect();
  },[staff,showing]);
  const stack=<div className={'toast-stack pointer-events-none fixed z-50 grid gap-2'+(staff?' toast-stack-staff':'')} aria-live="polite" aria-relevant="additions text">
    <AnimatePresence initial={false}>{items.map(item=>{
      const warning=['warning','low-stock','out-of-stock','critical'].includes(item.type);
      const Icon=item.type==='error'?AlertCircle:warning?CircleAlert:item.type==='information'?Info:Check;
      return <motion.div initial={{opacity:0,y:-8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} layout key={item.id}
        className={'toast toast-rich '+item.type} style={{'--toast-duration':item.duration+'ms'}}>
        <Icon size={19} className="shrink-0" aria-hidden="true"/><div className="grid min-w-0 flex-1 gap-1"><span>{item.message}</span>
          {item.action&&<Link className="text-button min-h-8 w-fit" to={item.action.to} onClick={()=>remove(item.id)}>{item.action.label}</Link>}{item.extraAction&&<Link className="text-button min-h-8 w-fit" to={item.extraAction.to} onClick={()=>remove(item.id)}>{item.extraAction.label}</Link>}
        </div><button type="button" aria-label="Dismiss message" onClick={()=>remove(item.id)}><X size={17}/></button>
        <span className="toast-progress" aria-hidden="true"/>
      </motion.div>;
    })}</AnimatePresence>
  </div>;
  return dialog?.isConnected ? createPortal(stack,dialog) : stack;
}

let storeScrollLock;
function lockStoreScroll(store) {
  if(!storeScrollLock) {
    storeScrollLock={count:0,top:window.scrollY,left:window.scrollX};
    document.body.style.setProperty('--store-scroll-offset',-storeScrollLock.top+'px');
    document.body.setAttribute('data-store-scroll-locked','');
  }
  storeScrollLock.count++;
  return ()=>{
    if(--storeScrollLock.count)return;
    const {top,left}=storeScrollLock;
    storeScrollLock=null;
    document.body.removeAttribute('data-store-scroll-locked');
    document.body.style.removeProperty('--store-scroll-offset');
    if(!store.isConnected)return;
    const path=window.location.pathname+window.location.search;
    const restore=()=>window.scrollTo({top,left,behavior:'instant'});
    restore();
    requestAnimationFrame(()=>{
      if(store.isConnected&&!storeScrollLock&&path===window.location.pathname+window.location.search)restore();
    });
  };
}

export function Dialog({title,children,onClose,wide=false,drawer=false,fixedHeader=false,className=''}) {
  const ref=useRef(null);
  const leaving=useRef(false);
  const backdropPressed=useRef(false);
  const titleId=useId();
  useEffect(()=>{
    const dialog=ref.current,prior=document.activeElement;
    const store=dialog.closest('.kiosk[data-app-layout]');
    const unlock=store?lockStoreScroll(store):null;
    dialog.showModal();
    return ()=>{
      dialog.close();
      if(prior?.isConnected&&!document.querySelector('dialog[open]'))prior.focus({preventScroll:true});
      unlock?.();
    };
  },[]);
  const dismiss=()=>{
    const dialog=ref.current;
    if(!dialog.closest('.kiosk[data-app-layout][data-motion="on"]')||matchMedia('(prefers-reduced-motion: reduce)').matches||!dialog.animate){
      onClose();
      return;
    }
    if(leaving.current)return;
    leaving.current=true;
    const finish=()=>{if(dialog.isConnected)onClose();};
    void dialog.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(14px)'}],
      {duration:145,easing:'ease-in',fill:'forwards'}).finished.then(finish,finish);
  };
  const header=<header className="dialog-heading"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={dismiss}><X size={20}/></button></header>;
  return <dialog ref={ref} aria-labelledby={titleId} className={['dialog',drawer?'dialog-drawer':wide?'dialog-wide':'',fixedHeader?'dialog-fixed':'',className].filter(Boolean).join(' ')}
    onCancel={event=>{event.preventDefault();dismiss();}}
    onPointerDown={event=>{backdropPressed.current=event.target===ref.current;}}
    onPointerCancel={()=>{backdropPressed.current=false;}}
    onClick={event=>{
      const startedOnBackdrop=backdropPressed.current;
      backdropPressed.current=false;
      if(startedOnBackdrop&&event.target===ref.current)dismiss();
    }}>
    {fixedHeader?<div className="dialog-frame">{header}<div className="dialog-scroll">{children}</div></div>:<div className="dialog-body">{header}{children}</div>}
  </dialog>;
}

export function Empty({ title,description,action }) {
  return <div className="empty"><PackageOpen size={31} strokeWidth={1.5} /><strong>{title}</strong>{description && <span>{description}</span>}{action}</div>;
}

export function Failure({ query, title = 'Could not load this section' }) {
  return <div className="failure" role="alert"><AlertCircle size={21}/><div><strong>{title}</strong><p>{query.error?.message}</p></div><button className="secondary" onClick={() => query.refetch()}>Retry</button></div>;
}

export function Skeleton({ count = 4 }) {
  return <div className="skeleton-grid" aria-busy="true">{Array.from({length:count},(_,i) => <div className="skeleton" key={i}/>)}</div>;
}

export function Pager({ page,pages,onPage }) {
  if (pages <= 1) return null;
  return <nav className="pager" aria-label="Pagination"><button className="icon-button" disabled={page === 1} onClick={() => onPage(page-1)} aria-label="Previous page"><ChevronLeft size={19}/></button><span>{page} / {pages}</span><button className="icon-button" disabled={page >= pages} onClick={() => onPage(page+1)} aria-label="Next page"><ChevronRight size={19}/></button></nav>;
}

export function Field({ label,children,...props }) {
  const generated = useId();
  const id = children?.props?.id || props.id || generated;
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children ? cloneElement(children,{id}) : <input {...props} id={id}/>}
  </div>;
}

export { ThemeProvider,useTheme } from '../../context/theme.jsx';

export { defaultSettings,useSettings,useSession,useLogout,useAdmin,useAction,upload } from '../../hooks/retail.js';
