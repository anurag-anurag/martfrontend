import { cloneElement, useEffect, useId, useRef } from 'react';
import { AnimatePresence,motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { AlertCircle,Check,CircleAlert,Info, ChevronLeft, ChevronRight, PackageOpen, ShoppingBasket, X } from 'lucide-react';
import { useMessages } from '../../store/kiosk.js';
import { defaultSettings } from '../../hooks/retail.js';

export function Brand({ name = defaultSettings.name,logo,small = false }) {
  const original = name === defaultSettings.name;
  return <span className={'brand ' + (small ? 'brand-small' : '')}><span className="brand-mark">{logo ? <img src={logo} alt="" /> : <ShoppingBasket size={23} strokeWidth={2} />}</span><span>{original ? <>SmartMart<span className="brand-accent">360</span></> : name}</span></span>;
}

export function Toasts() {
  const { items,remove } = useMessages();
  return <div className="pointer-events-none fixed right-3 bottom-3 z-50 grid w-[min(91vw,365px)] gap-2 [&>*]:pointer-events-auto" aria-live="polite">
    <AnimatePresence initial={false}>{items.map(item=>{
      const warning=['warning','low-stock','out-of-stock','critical'].includes(item.type);
      const Icon=item.type==='error'?AlertCircle:warning?CircleAlert:item.type==='information'?Info:Check;
      return <motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}} layout key={item.id} className={'toast toast-rich '+item.type}>
        <Icon size={19} className="shrink-0" aria-hidden="true"/><div className="grid min-w-0 flex-1 gap-1"><span>{item.message}</span>
          {item.action&&<Link className="text-button min-h-8 w-fit" to={item.action.to} onClick={()=>remove(item.id)}>{item.action.label}</Link>}{item.extraAction&&<Link className="text-button min-h-8 w-fit" to={item.extraAction.to} onClick={()=>remove(item.id)}>{item.extraAction.label}</Link>}
        </div><button type="button" aria-label="Dismiss message" onClick={()=>remove(item.id)}><X size={17}/></button>
        <span className="toast-progress" aria-hidden="true"/>
      </motion.div>;
    })}</AnimatePresence>
  </div>;
}

export function Dialog({title,children,onClose,wide=false,drawer=false,fixedHeader=false,className=''}) {
  const ref=useRef(null);
  const titleId=useId();
  useEffect(()=>{
    const dialog=ref.current,prior=document.activeElement;
    dialog.showModal();
    return ()=>{
      dialog.close();
      if(prior?.isConnected&&!document.querySelector('dialog[open]'))prior.focus({preventScroll:true});
    };
  },[]);
  const header=<header className="dialog-heading"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={20}/></button></header>;
  return <dialog ref={ref} aria-labelledby={titleId} className={['dialog',drawer?'dialog-drawer':wide?'dialog-wide':'',fixedHeader?'dialog-fixed':'',className].filter(Boolean).join(' ')}
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===ref.current)onClose();}}>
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
