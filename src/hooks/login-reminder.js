import { useEffect } from 'react';
import { useKiosk } from '../store/kiosk.js';
import { useSession,useSettings } from './retail.js';

export const reminderEvent='smartmart-login-reminder';
let consumed=false;
let startedAt;
export function consumeReminder() { consumed=true; }

export function LoginReminderController() {
  const session=useSession();
  const {data}=useSettings();
  const policy=data?.experience;
  const signedIn=session.data?.role==='Customer';
  useEffect(()=>{
    if(signedIn){consumeReminder();return;}
    if(consumed||!session.isSuccess||!policy?.loginReminder)return;
    startedAt??=Date.now();
    const remaining=startedAt+policy.loginReminderSeconds*1000-Date.now();
    let observe;
    let unsubscribe;
    const stopWaiting=()=>{
      observe?.disconnect();
      unsubscribe?.();
      document.removeEventListener('visibilitychange',openWhenReady);
    };
    function openWhenReady() {
      if(consumed){stopWaiting();return;}
      if(document.hidden||useKiosk.getState().reminderBlocked||document.querySelector('dialog[open]'))return;
      consumeReminder();
      stopWaiting();
      window.dispatchEvent(new Event(reminderEvent));
    }
    const timer=setTimeout(()=>{
      observe=new MutationObserver(openWhenReady);
      observe.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
      unsubscribe=useKiosk.subscribe(openWhenReady);
      document.addEventListener('visibilitychange',openWhenReady);
      openWhenReady();
    },Math.max(0,remaining));
    return ()=>{clearTimeout(timer);stopWaiting();};
  },[policy?.loginReminder,policy?.loginReminderSeconds,session.isSuccess,signedIn]);
  return null;
}

