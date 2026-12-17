import { Link,useLocation,useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/common/auth-shell.jsx';
import { MobileSignIn } from '../../components/customer/mobile-sign-in.jsx';
import { defaultSettings,useSettings } from '../../components/ui/index.jsx';
import { useShowroomLive } from '../../hooks/showroom.js';
import { phrase } from '../../utils/kiosk.js';
import { useAnimationQuality } from '../../hooks/use-animation-quality.js';

export function AccountPage({registration=false}) {
  useShowroomLive();
  const store=useSettings().data||defaultSettings;
  const available=store.experience.registration;
  const animation=useAnimationQuality(store.experience);
  const designStore=animation.resolved==='disabled'?{...store,experience:{...store.experience,animations:false}}:store;
  const navigate=useNavigate();
  const {state}=useLocation();
  const language=state?.language||store.locale;
  const t=(en,hi)=>phrase(language,en,hi);
  const switchPage=<Link className="text-button" state={{language}} to={registration?'/login':'/register'}>
    {registration?t('Already have an account? Sign in','पहले से खाता है? साइन इन करें'):t('Create a customer account','ग्राहक खाता बनाएं')}
  </Link>;
  return <AuthShell store={designStore} tag={t('SMARTMART CUSTOMER','स्मार्टमार्ट ग्राहक')}
    title={t('Your next store visit starts here.','आपकी अगली खरीदारी यहाँ से शुरू होती है।')}
    description={t('Browse the showroom and find everything you need for your next visit.','शोरूम देखें और अगली खरीदारी के लिए अपनी ज़रूरत का सामान खोजें।')}
    back={t('Browse as a guest','बिना खाते के देखें')}>
    <h2 className="mb-2 text-3xl font-semibold tracking-tight">
      {registration?t('Create an account','खाता बनाएं'):t('Customer sign in','ग्राहक साइन इन')}
    </h2>
    <p className="mb-6 text-sm text-muted">{registration?t('Create your account with your name and mobile number.','नाम और मोबाइल नंबर से अपना खाता बनाएं।')
      :t('Sign in with the mobile number on your customer account.','अपने ग्राहक खाते के मोबाइल नंबर से साइन इन करें।')}</p>
    {registration&&!available?<div className="grid gap-3"><p className="text-sm text-muted" role="status">
      {t('Customer registration is currently closed.','नए ग्राहक खाते अभी बंद हैं।')}</p>{switchPage}</div>
      :<MobileSignIn locale={language} registration={registration} onSuccess={()=>navigate('/',{replace:true})}>
        {(registration||available)&&switchPage}
      </MobileSignIn>}
  </AuthShell>;
}
