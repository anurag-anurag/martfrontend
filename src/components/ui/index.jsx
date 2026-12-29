import { cloneElement, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence,motion } from 'framer-motion';
import { Link,useLocation } from 'react-router-dom';
import { AlertCircle,ArrowLeft,Check,CircleAlert,Info, ChevronLeft, ChevronRight, PackageOpen, X } from 'lucide-react';
import { useMessages } from '../../store/kiosk.js';
import { defaultSettings } from '../../hooks/retail.js';
import { useCompactStore } from '../../hooks/store-app.js';
import { MobileScreenHeader } from '../customer/mobile-screen.jsx';
import { AdminAppHeader } from '../admin/app-header.jsx';
import { isNativeAdmin } from '../../services/admin-native.js';

let brandShinePlayed = false;

export function BrandLogo({ name = defaultSettings.name,logo,variant='navbar',print=false }) {
  const sun='/media/surya-sun.svg';
  const custom=logo&&logo!==sun&&logo!=='/media/surya-store-badge.png'&&logo!=='/startup/store.svg';
  const compact=variant==='symbol';
  const [shine,setShine]=useState(() => variant==='navbar' && !brandShinePlayed);
  useEffect(()=>{
    if(!shine)return undefined;
    const timer=setTimeout(()=>{brandShinePlayed=true;setShine(false);},1900);
    return ()=>clearTimeout(timer);
  },[shine]);
  return <span data-brand-shine={shine?'on':undefined} className={'brand '+(variant==='small'||compact?'brand-small':'')+(variant==='full'?' brand-full':'')}>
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
      return <motion.div initial={{opacity:0,y:-8,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,x:32,scale:.96}}
        transition={{duration:.19,ease:[.22,1,.36,1]}} layout key={item.id}
        drag="x" dragConstraints={{left:-120,right:140}} dragElastic={0.18}
        onDragEnd={(_,info)=>{if(Math.abs(info.offset.x)>72||Math.abs(info.velocity.x)>360)remove(item.id);}}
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

export function Dialog({title,titleAccessory=null,subtitle='',actions=null,footer=null,children,onClose,beforeDismiss,wide=false,drawer=false,fixedHeader=false,scrollLayout=false,dismissible=true,fullscreenMobile=false,backLabel='Back',className=''}) {
  const isCompact=useCompactStore();
  const nativeAdmin=isNativeAdmin();
  const useMobileScreen=fullscreenMobile&&(isCompact||nativeAdmin);
  const useSheet=!nativeAdmin&&!useMobileScreen&&isCompact&&!drawer;
  const ref=useRef(null);
  const leaving=useRef(false);
  const backdropPressed=useRef(false);
  const sheetDrag=useRef(null);
  const titleId=useId();
  useEffect(()=>{
    const dialog=ref.current,prior=document.activeElement;
    const store=dialog.closest('.kiosk[data-app-layout], .admin-app[data-admin-compact="true"]');
    const unlock=store?lockStoreScroll(store):null;
    dialog.showModal();
    return ()=>{
      dialog.close();
      if(prior?.isConnected&&!document.querySelector('dialog[open]'))prior.focus({preventScroll:true});
      unlock?.();
    };
  },[]);
  const dismiss=(force=false,immediate=false)=>{
    if(!force&&!dismissible)return;
    if(leaving.current)return;
    const dialog=ref.current;
    if(beforeDismiss?.()===false) {
      dialog.style.transform='';
      return;
    }
    const reduced=dialog.closest('[data-motion="off"]')||document.documentElement.dataset.motionLevel==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(immediate||reduced||!dialog.animate){
      onClose();
      return;
    }
    leaving.current=true;
    const finish=()=>{if(dialog.isConnected)onClose();};
    const isCompactDialog=Boolean(dialog.closest('.kiosk[data-app-layout], .admin-app[data-admin-compact="true"]'));
    const isDrawer=dialog.classList.contains('dialog-drawer');
    const exitTo=isCompactDialog
      ?(useMobileScreen?'translate3d(3.5rem, 0, 0) scale(0.982)':'translate3d(0, 3.75rem, 0) scale(0.99)')
      :(isDrawer?'translate3d(2.5rem, 0, 0)':'translate3d(0, 10px, 0) scale(0.972)');
    void dialog.animate(
      [
        {opacity:1,transform:dialog.style.transform||'translate3d(0, 0, 0) scale(1)'},
        {opacity:0,transform:exitTo},
      ],
      {duration:isCompactDialog?205:175,easing:'cubic-bezier(0.32, 0, 0.67, 0)',fill:'forwards'},
    ).finished.then(finish,finish);
  };
  const startSheetDrag=event=>{
    const dialog=ref.current;
    if(!dismissible||!useSheet||!dialog||event.button>0)return;
    if(!dialog.closest('.kiosk[data-app-layout], .admin-app[data-admin-compact="true"]'))return;
    if(event.target.closest('button, a, input, select, textarea'))return;
    sheetDrag.current={id:event.pointerId,y:event.clientY,dy:0,t:Date.now()};
    dialog.classList.add('is-dragging');
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveSheetDrag=event=>{
    const drag=sheetDrag.current,dialog=ref.current;
    if(!drag||drag.id!==event.pointerId||!dialog)return;
    const dy=Math.max(0,event.clientY-drag.y);
    drag.dy=dy;
    dialog.style.transform=dy>0?`translate3d(0, ${dy}px, 0)`:'';
  };
  const endSheetDrag=event=>{
    const drag=sheetDrag.current,dialog=ref.current;
    if(!drag||drag.id!==event.pointerId||!dialog)return;
    sheetDrag.current=null;
    dialog.classList.remove('is-dragging');
    const elapsed=Math.max(1,Date.now()-drag.t);
    const velocity=drag.dy/elapsed;
    if(drag.dy>88||(drag.dy>32&&velocity>0.48)){
      dismiss(true);
      return;
    }
    dialog.style.transform='';
  };
  const ScrollArea=scrollLayout?motion.div:"div";
  const dragBind=useSheet?{onPointerDown:startSheetDrag,onPointerMove:moveSheetDrag,onPointerUp:endSheetDrag,onPointerCancel:endSheetDrag}:{};
  const heading = <h2 id={titleId}>{title}</h2>;
  const headingContent = titleAccessory ? <div className="dialog-title-row">{heading}{titleAccessory}</div> : heading;
  const header=nativeAdmin
    ? <AdminAppHeader title={title} titleId={titleId} subtitle={subtitle} actions={actions}
        leading={useMobileScreen ? <button type="button" className="icon-button" aria-label={backLabel} onClick={()=>dismiss(true)}><ArrowLeft size={20}/></button> : undefined}
        trailing={!useMobileScreen ? <button type="button" className="icon-button" aria-label="Close" onClick={()=>dismiss(true)}><X size={20}/></button> : undefined}/>
    : useMobileScreen
    ? <MobileScreenHeader title={title} titleAccessory={titleAccessory} subtitle={subtitle} backLabel={backLabel} onBack={()=>dismiss(true)} actions={actions}/>
    : useSheet && dismissible
      ? <div className="dialog-head-group"><div className="sheet-drag-handle" aria-hidden="true" {...dragBind}><span/></div><header className="dialog-heading" {...dragBind}>{headingContent}<div className="dialog-head-actions">{actions}<button type="button" className="icon-button" aria-label="Close" onClick={()=>dismiss(true)}><X size={20}/></button></div></header></div>
      : <header className="dialog-heading">{headingContent}<div className="dialog-head-actions">{actions}<button type="button" className="icon-button" aria-label="Close" onClick={()=>dismiss(true)}><X size={20}/></button></div></header>;
  return <dialog ref={ref} aria-labelledby={nativeAdmin||!useMobileScreen?titleId:undefined} aria-label={!nativeAdmin&&useMobileScreen?title:undefined} className={['dialog',nativeAdmin?'admin-native-dialog':'',useMobileScreen?'dialog-fullscreen-mobile admin-fullscreen-dialog':useSheet?'store-sheet':'',drawer?'dialog-drawer':wide?'dialog-wide':'',fixedHeader||useMobileScreen||nativeAdmin?'dialog-fixed':'',className].filter(Boolean).join(' ')}
    onCancel={event=>{
      event.preventDefault();
      const androidBack=event.nativeEvent.detail?.androidBack===true;
      dismiss(androidBack,androidBack);
    }}
    onPointerDown={event=>{backdropPressed.current=event.target===ref.current;}}
    onPointerCancel={()=>{backdropPressed.current=false;}}
    onClick={event=>{
      const startedOnBackdrop=backdropPressed.current;
      backdropPressed.current=false;
      if(dismissible&&startedOnBackdrop&&event.target===ref.current)dismiss();
    }}>
    {(fixedHeader||useMobileScreen||nativeAdmin)?<div className="dialog-frame">{header}<ScrollArea className="dialog-scroll" {...(scrollLayout?{layoutScroll:true}:{})}>{children}</ScrollArea>{footer}</div>:<div className="dialog-body">{header}{children}</div>}
  </dialog>;
}

export function Empty({ title,description,action }) {
  return <div className="empty"><PackageOpen size={31} strokeWidth={1.5} /><strong>{title}</strong>{description && <span>{description}</span>}{action}</div>;
}

export function Failure({ query, title = 'Could not load this section' }) {
  return <div className="failure" role="alert"><AlertCircle size={21}/><div><strong>{title}</strong><p>{query.error?.message}</p></div><button className="secondary" onClick={() => query.refetch()}>Retry</button></div>;
}

export function Skeleton({ count = 4, variant = 'cards' }) {
  if (variant === 'page') {
    return (
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6" aria-busy="true">
        <div className="skeleton-card h-44 sm:h-56" />
        <div className="skeleton-grid">
          {Array.from({ length: 4 }, (_, i) => (
            <div className="skeleton skeleton-card" key={i}>
              <span className="skeleton-media" />
              <span className="skeleton-line w-4/5" />
              <span className="skeleton-line w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (variant === 'rows') {
    return (
      <div className="grid gap-2.5" aria-busy="true">
        {Array.from({ length: count }, (_, i) => (
          <div className="skeleton skeleton-row" key={i}>
            <span className="skeleton-line w-2/5" />
            <span className="skeleton-line w-1/4" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="skeleton-grid" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton skeleton-card" key={i}>
          <span className="skeleton-media" />
          <span className="skeleton-line w-4/5" />
          <span className="skeleton-line w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function Pager({ page,pages,onPage }) {
  if (pages <= 1) return null;
  return <nav className="pager" aria-label="Pagination"><button className="icon-button" disabled={page === 1} onClick={() => onPage(page-1)} aria-label="Previous page"><ChevronLeft size={19}/></button><span>{page} / {pages}</span><button className="icon-button" disabled={page >= pages} onClick={() => onPage(page+1)} aria-label="Next page"><ChevronRight size={19}/></button></nav>;
}

export function Field({ label,children,hint,...props }) {
  const generated = useId();
  const id = children?.props?.id || props.id || generated;
  const hintId = hint ? id + '-hint' : undefined;
  const inputProps = children?.props || props;
  const description = [inputProps['aria-describedby'], hintId].filter(Boolean).join(' ') || undefined;
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children ? cloneElement(children,{id,'aria-describedby':description}) : <input {...props} id={id} aria-describedby={description}/>}
    {hint && <small id={hintId} className="text-xs font-normal text-muted">{hint}</small>}
  </div>;
}

export { Select } from './select.jsx';

export { ThemeProvider,useTheme } from '../../context/theme.jsx';

export { defaultSettings,useSettings,useSession,useLogout,useAdmin,useAction,upload,reprocessPhoto } from '../../hooks/retail.js';
