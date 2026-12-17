import { useState } from 'react';
import { motion,useReducedMotion } from 'framer-motion';
import { ArrowLeft,BarChart3,Boxes,Eye,EyeOff,ScanLine,ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RevealWords } from '../../animations/reveal.jsx';
import { Brand,Field } from '../ui/index.jsx';

function PasswordInput({ visible, toggleLabel, onToggle, className = '', ...props }) {
  return <div className="relative">
    <input {...props} type={visible ? 'text' : 'password'} className={'w-full pr-12 ' + className}/>
    <button className="icon-button absolute inset-y-0 right-1 my-auto min-h-10 size-10"
      type="button" aria-label={toggleLabel} aria-pressed={visible} disabled={props.disabled} onClick={onToggle}>
      {visible ? <Eye size={17} aria-hidden="true"/> : <EyeOff size={17} aria-hidden="true"/>}
    </button>
  </div>;
}

export function PasswordField({ label, hint, strength, locale='en', ...props }) {
  const [visible,setVisible] = useState(false);
  const score = strength === undefined ? 0 : [strength.length >= 12,/[a-z]/i.test(strength) && /[A-Z]/.test(strength),/\d/.test(strength),/[^\p{L}\d]/u.test(strength)].filter(Boolean).length;
  const hi = locale === 'hi';
  const toggleLabel = visible ? (hi ? 'पासवर्ड छिपाएं' : 'Hide password') : (hi ? 'पासवर्ड दिखाएं' : 'Show password');
  return <div className="grid gap-2">
    <Field label={label} hint={hint}>
      <PasswordInput {...props} visible={visible} toggleLabel={toggleLabel} onToggle={() => setVisible(value => !value)}/>
    </Field>
    {!!strength && <div aria-live="polite" className="grid gap-1.5 text-xs text-muted"><div className="grid grid-cols-4 gap-1.5" aria-hidden="true">{Array.from({length:4},(_,i) => <i key={i} className={'h-1 rounded-full ' + (score > i ? 'bg-accent' : 'bg-line')}/>)}</div>{hi ? 'पासवर्ड की मज़बूती' : 'Password strength'} · {hi ? ['कमज़ोर','कमज़ोर','ठीक','अच्छा','मज़बूत'][score] : ['Weak','Weak','Fair','Good','Strong'][score]}</div>}
  </div>;
}
export function AuthShell({ store,title,tag,description,staff=false,back='Back to store',tools,children }) {
  const animation=!useReducedMotion()&&store.experience?.animations!==false&&store.experience?.animationIntensity!==0;
  return <main className={'auth-layout grid min-h-dvh content-start bg-surface lg:content-stretch lg:grid-cols-[1.05fr_1fr]'+(staff?' staff-auth':'')} data-store-3d="" data-motion={animation ? 'on' : 'off'}>
    <section className="auth-visual relative isolate flex min-h-64 flex-col justify-between overflow-hidden p-6 sm:p-10 lg:min-h-dvh lg:px-[9%] lg:py-12">
      <Link to="/" className={'z-10 w-fit'+(staff?' staff-auth-brand':'')} aria-label={store.name}><Brand name={store.name} logo={store.logo}/></Link>
      {tools&&<div className="staff-auth-tools z-10">{tools}</div>}
      {staff?<motion.div aria-hidden="true" initial={animation?{opacity:0,y:20}:false} animate={{opacity:1,y:0}} className="staff-auth-preview pointer-events-none absolute inset-inline-start-[9%] bottom-[17%] w-[min(60%,25rem)]">
        {[BarChart3,Boxes,ScanLine].map((Icon,index)=><span key={index}><Icon size={28} strokeWidth={1.5}/></span>)}
      </motion.div>:<picture className="store-auth-art pointer-events-none absolute -bottom-8 -right-9 -z-10 hidden w-[min(63%,570px)] opacity-80 lg:bottom-10 lg:block lg:w-[82%]">
        <source srcSet="/media/creative/hero-general-tablet.webp" type="image/webp"/>
        <img src="/media/creative/hero-general.svg" alt="" width="720" height="424" className="w-full" decoding="async"/>
      </picture>}
      <motion.div initial={animation?{opacity:0,y:12}:false} animate={{opacity:1,y:0}} className="z-10 max-w-xl py-6 lg:pb-64">
        <p className="auth-kicker">{staff && <ShieldCheck size={15}/>} {tag}</p><h1 className="my-3 max-w-[14ch] text-4xl font-semibold leading-[1.01] tracking-[-.05em] sm:text-5xl xl:text-6xl" aria-label={title}><RevealWords text={title} enabled={animation} depth/></h1><p className="max-w-[34ch] text-sm leading-relaxed auth-copy sm:text-base">{description}</p>
      </motion.div>
      <Link to="/" className="z-10 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium auth-back"><ArrowLeft size={15}/>{back}</Link>
    </section>
    <section className="flex items-center justify-center px-5 py-8 sm:p-10">
      <motion.div
        className="auth-fields w-full max-w-[450px] rounded-3xl border border-line bg-card/90 p-6 shadow-xl backdrop-blur sm:p-9"
        initial={animation ? { opacity: 0, y: 18, scale: 0.978 } : false}
        animate={animation ? { opacity: 1, y: 0, scale: 1 } : undefined}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </section>
  </main>;
}
