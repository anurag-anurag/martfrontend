import { useState } from 'react';
import { ArrowRight,ShoppingBag } from 'lucide-react';
import { motion,useReducedMotion } from 'framer-motion';
import { MobileVerification } from './mobile-verification.jsx';
import { BrandLogo,Dialog } from '../ui/index.jsx';
import { phrase } from '../../utils/kiosk.js';

export function ShoppingLogin({locale,settings,allowGuest,initialView,onClose,onSuccess}) {
  const [requestedView,setView]=useState(initialView);
  const view=requestedView==='register'&&!settings.experience.registration?'login':requestedView;
  const reduced=useReducedMotion();
  const t=(a,b)=>phrase(locale,a,b);
  const animated=settings.experience.loginAnimations&&!reduced;
  const labels={
    welcome:t(`Welcome to ${settings.name}`,`${settings.name} में आपका स्वागत है`),
    login:t('Customer sign in','ग्राहक साइन इन'),register:t('Create an account','खाता बनाएं'),
  };
  return <Dialog fixedHeader title={labels[view]} onClose={onClose} className="shopping-login">
    <BrandLogo name={settings.name} logo={settings.logo} variant="small"/>
    {view==='welcome'?<div className="grid gap-4">
      <motion.div initial={animated?{opacity:0,y:6}:false} animate={{opacity:1,y:0}} className="welcome-art">
        <div><ShoppingBag size={24} aria-hidden="true"/><p>{t('Sign in to keep your favourites and review past purchases.','पसंदीदा उत्पाद सहेजने और पिछली खरीदारी देखने के लिए साइन इन करें।')}</p></div>
        <img className={animated?'floating-object':undefined} src="/media/hero.svg" alt=""/>
      </motion.div>
      <div className="flex flex-wrap gap-2">
        <button className="primary" onClick={()=>setView('login')}>{t('Sign In','साइन इन')}<ArrowRight size={16}/></button>
        {settings.experience.registration&&<button className="secondary" onClick={()=>setView('register')}>{t('Create Account','खाता बनाएं')}</button>}
        {allowGuest&&<button className="text-button" onClick={onClose}>{t('Continue as Guest','अतिथि के रूप में जारी रखें')}</button>}
      </div>
    </div>:<MobileVerification key={view} purpose={view==='register'?'register':'login'} onSuccess={onSuccess}>
      {allowGuest&&<button className="text-button" type="button" onClick={onClose}>{t('Continue as Guest','अतिथि के रूप में जारी रखें')}</button>}
      {settings.experience.registration&&<button className="text-button" type="button" onClick={()=>setView(view==='login'?'register':'login')}>{view==='login'?t('Create Account','खाता बनाएं'):t('Sign In','साइन इन')}</button>}
    </MobileVerification>}
  </Dialog>;
}
