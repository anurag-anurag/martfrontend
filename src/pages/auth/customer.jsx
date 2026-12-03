import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link,useLocation,useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion,useReducedMotion } from 'framer-motion';
import { ArrowRight,LoaderCircle } from 'lucide-react';
import { send } from '../../services/api.js';
import { message,useKiosk } from '../../store/kiosk.js';
import { Field,defaultSettings,useSettings } from '../../components/ui/index.jsx';
import { AuthShell,PasswordField } from '../../components/common/auth-shell.jsx';
import { useShowroomLive } from '../../hooks/showroom.js';
import { phrase } from '../../utils/kiosk.js';

export function CustomerForm({ locale,registration,onSuccess,children }) {
  const client = useQueryClient();
  const reduced=useReducedMotion();
  const [error,setError] = useState('');
  const { register,handleSubmit,formState,watch } = useForm({ defaultValues:{name:'',phone:'',email:'',password:''} });
  const t = (a,b) => phrase(locale,a,b);
  const submit = async values => {
    const version=useKiosk.getState().sessionVersion;
    setError('');
    if (registration && new TextEncoder().encode(values.password).length > 72) return setError(t('Keep the password within 72 UTF-8 bytes.','पासवर्ड को 72 UTF-8 बाइट तक रखें।'));
    try {
      const user = await send(registration ? '/auth/register' : '/auth/login',registration ? values : {email:values.email,password:values.password,portal:'kiosk'});
      if(version!==useKiosk.getState().sessionVersion){await send('/auth/logout').catch(()=>{});return;}
      useKiosk.getState().authorize(user._id,true);
      client.setQueryData(['session','customer'],user);
      onSuccess();
      message(t('You’re signed in.','आप साइन इन हैं।'));
    } catch (error) {setError(error.message);}
  };
  return <motion.form initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} className="grid gap-4" onSubmit={handleSubmit(submit)}>
    {registration && <><Field label={t('Name','नाम')} required maxLength={180} autoComplete="name" {...register('name')}/><Field label={t('Phone (optional)','फ़ोन (वैकल्पिक)')} type="tel" autoComplete="tel" maxLength={30} {...register('phone')}/></>}
    <Field label={t('Email','ईमेल')} type="email" inputMode="email" autoCapitalize="none" required autoComplete="username" {...register('email')}/>
    <PasswordField label={t('Password','पासवर्ड')} locale={locale} strength={registration ? watch('password') : undefined} minLength={registration ? 12 : 1} required autoComplete={registration ? 'new-password' : 'current-password'} {...register('password')}/>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="primary w-full" disabled={formState.isSubmitting}>{formState.isSubmitting && <LoaderCircle size={17} className="motion-safe:animate-spin"/>}{registration ? t('Create account','खाता बनाएं') : t('Sign in','साइन इन')}<ArrowRight size={16}/></button>
    {children}
  </motion.form>;
}

export function AccountPage({ registration=false }) {
  useShowroomLive();
  const policy=useSettings();
  const store=policy.data || defaultSettings;
  const available=store.experience.registration;
  const navigate = useNavigate();
  const location=useLocation();
  const language=location.state?.language || store.locale;
  const t = (a,b) => phrase(language,a,b);
  return <AuthShell store={store} tag={t('SMARTMART CUSTOMER','स्मार्टमार्ट ग्राहक')} title={t('Your next store visit starts here.','आपकी अगली खरीदारी यहाँ से शुरू होती है।')} description={t('Browse the showroom and keep your favourites for your next visit.','शोरूम देखें और अगली बार के लिए अपने पसंदीदा उत्पाद सहेजें।')} back={t('Browse as a guest','बिना खाते के देखें')}>
    <h2 className="mb-2 text-3xl font-semibold tracking-tight">{registration ? t('Create an account','खाता बनाएं') : t('Customer sign in','ग्राहक साइन इन')}</h2>
    <p className="mb-6 text-sm text-muted">{registration ? t('Save products you would like to see again.','अपने पसंदीदा उत्पाद सहेजें।') : t('Open your saved products and purchase history.','सहेजे गए उत्पाद और खरीदारी इतिहास देखें।')}</p>
    {registration&&!available?<p className="text-sm text-muted" role="status">{t('Customer registration is currently closed.','नए ग्राहक खाते अभी बंद हैं।')} <Link className="text-button" to="/login" state={{language}}>{t('Sign in','साइन इन')}</Link></p>:<CustomerForm locale={language} registration={registration} onSuccess={() => navigate('/',{replace:true})}>
      {(registration||available)&&<Link className="text-button" state={{language}} to={registration ? '/login' : '/register'}>{registration ? t('Already have an account?','पहले से खाता है?') : t('Create a customer account','ग्राहक खाता बनाएं')}</Link>}
    </CustomerForm>}
  </AuthShell>;
}
