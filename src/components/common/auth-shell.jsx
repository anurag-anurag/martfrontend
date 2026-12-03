import { useState } from 'react';
import { motion,useReducedMotion } from 'framer-motion';
import { ArrowLeft,BarChart3,Boxes,Eye,EyeOff,ScanLine,ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RevealWords } from '../../animations/reveal.jsx';
import { Brand,Field } from '../ui/index.jsx';

export function PasswordField({ label, strength, locale='en', ...props }) {
  const [visible,setVisible] = useState(false);
  const score = strength === undefined ? 0 : [strength.length >= 12,/[a-z]/i.test(strength) && /[A-Z]/.test(strength),/\d/.test(strength),/[^\p{L}\d]/u.test(strength)].filter(Boolean).length;
  const hi = locale === 'hi';
  return <div className="relative grid gap-2">
    <Field label={label} type={visible ? 'text' : 'password'} className="pr-12" {...props}/>
    <button className="icon-button absolute top-5 right-1 min-h-10 size-10" type="button" aria-label={visible ? (hi ? 'पासवर्ड छिपाएं' : 'Hide password') : (hi ? 'पासवर्ड दिखाएं' : 'Show password')} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
    {!!strength && <div aria-live="polite" className="grid gap-1.5 text-xs text-muted"><div className="grid grid-cols-4 gap-1.5" aria-hidden="true">{Array.from({length:4},(_,i) => <i key={i} className={'h-1 rounded-full ' + (score > i ? 'bg-accent' : 'bg-line')}/>)}</div>{hi ? 'पासवर्ड की मज़बूती' : 'Password strength'} · {hi ? ['कमज़ोर','कमज़ोर','ठीक','अच्छा','मज़बूत'][score] : ['Weak','Weak','Fair','Good','Strong'][score]}</div>}
  </div>;
}
export function AuthShell({ store,title,tag,description,staff=false,back='Back to store', children }) {
  const animation=!useReducedMotion()&&store.experience?.animations!==false;
  return <main className="grid min-h-dvh content-start bg-surface lg:content-stretch lg:grid-cols-[1.05fr_1fr]">
    <section className="auth-visual relative isolate flex min-h-64 flex-col justify-between overflow-hidden p-6 sm:p-10 lg:min-h-dvh lg:px-[9%] lg:py-12">
      <Link to="/" className="z-10 w-fit" aria-label={store.name}><Brand name={store.name} logo={store.logo}/></Link>
      {staff?<motion.div aria-hidden="true" initial={animation?{opacity:0,y:20}:false} animate={{opacity:1,y:0}} className="pointer-events-none absolute right-7 bottom-[16%] hidden w-[min(66%,420px)] rotate-[-8deg] rounded-3xl border border-[#ddbb85]/40 bg-[#261d30]/55 p-6 shadow-2xl lg:grid">
        <div className="grid grid-cols-3 gap-3 text-[#ddbb85]">{[BarChart3,Boxes,ScanLine].map((Icon,index)=><span key={index} className="grid aspect-square place-items-center rounded-xl border border-[#ddbb85]/22 bg-[#f5efe7]/5"><Icon size={29} strokeWidth={1.25}/></span>)}</div>
        <div className="mt-5 flex h-24 items-end gap-2" aria-hidden="true">{[26,44,36,59,51,70,82,75,95].map(height=><i key={height} className="flex-1 rounded-t-lg bg-linear-to-t from-[#79528f] to-[#ddbb85]" style={{height:height+'%'}}/>)}</div>
      </motion.div>:<motion.img initial={animation?{opacity:0,x:20}:false} animate={{opacity:.68,x:0}} className="pointer-events-none absolute -bottom-8 -right-9 -z-10 w-[min(60%,570px)] max-w-none lg:bottom-10 lg:w-[82%]" src="/media/hero.svg" alt=""/>}
      {!staff&&<img src="/media/jewellery.svg" alt="" className={'pointer-events-none absolute right-5 bottom-[22%] hidden w-38 opacity-80 lg:block '+(animation?'floating-object':'')}/>}
      <motion.div initial={animation?{opacity:0,y:12}:false} animate={{opacity:1,y:0}} className="z-10 max-w-xl py-6 lg:pb-64">
        <p className="auth-kicker">{staff && <ShieldCheck size={15}/>} {tag}</p><h1 className="my-3 max-w-[14ch] text-4xl font-semibold leading-[1.01] tracking-[-.05em] sm:text-5xl xl:text-6xl" aria-label={title}><RevealWords text={title} enabled={animation}/></h1><p className="max-w-[34ch] text-sm leading-relaxed auth-copy sm:text-base">{description}</p>
      </motion.div>
      <Link to="/" className="z-10 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium auth-back"><ArrowLeft size={15}/>{back}</Link>
    </section>
    <section className="flex items-center justify-center px-5 py-8 sm:p-10">
      <motion.div className="auth-fields w-full max-w-[450px] rounded-3xl border border-line bg-card/90 p-6 shadow-xl backdrop-blur sm:p-9" initial={animation?{opacity:0,y:12}:false} animate={{opacity:1,y:0}}>{children}</motion.div>
    </section>
  </main>;
}
