import { useState } from 'react';
import { ArrowRight,ShoppingBag } from 'lucide-react';
import { motion,useReducedMotion } from 'framer-motion';
import { CustomerForm } from '../../pages/auth/customer.jsx';
import { Dialog } from '../ui/index.jsx';
import { phrase } from '../../utils/kiosk.js';

export function ShoppingLogin({locale,settings,allowGuest,intent,onClose,onSuccess}) {
  const [view,setView]=useState(intent?'login':'welcome');
  const reduced=useReducedMotion();
  const t=(a,b)=>phrase(locale,a,b);
  const animated=settings.experience.loginAnimations&&!reduced;
  const labels={
    welcome:t('Welcome to SmartMart 360','स्मार्टमार्ट 360 में आपका स्वागत है'),
    login:t('Customer sign in','ग्राहक साइन इन'),register:t('Create an account','खाता बनाएं'),
  };
  return <Dialog fixedHeader title={labels[view]} onClose={onClose} className="shopping-login">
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
    </div>:<CustomerForm key={view} locale={locale} registration={view==='register'} onSuccess={onSuccess}>
      {settings.experience.registration&&<button className="text-button" type="button" onClick={()=>setView(view==='login'?'register':'login')}>{view==='login'?t('Create Account','खाता बनाएं'):t('Sign In','साइन इन')}</button>}
    </CustomerForm>}
  </Dialog>;
}
