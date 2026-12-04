import { Component,lazy,Suspense,useEffect,useLayoutEffect,useState } from 'react';
import { useAnimate } from 'framer-motion/mini';
import { BrowserRouter,Link,Route,Routes,useLocation } from 'react-router-dom';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { LoginReminderController } from './hooks/login-reminder.js';
import { useAppViewport } from './hooks/store-app.js';
import { Empty,ThemeProvider,Toasts } from './components/ui/index.jsx';
import { BackgroundMusic } from './components/customer/background-music.jsx';
import './styles/index.css';
import './styles/store-app.css';
import './styles/admin-app.css';

const Kiosk=lazy(()=>import('./pages/customer/kiosk.jsx').then(module=>({default:module.Kiosk})));
const AccountPage=lazy(()=>import('./pages/auth/customer.jsx').then(module=>({default:module.AccountPage})));
const Admin = lazy(() => import('./routes/staff.jsx'));
const ShowroomUpdates = lazy(() => import('./hooks/showroom.js').then(module=>({default:module.ShowroomUpdates})));
const client = new QueryClient({ defaultOptions:{ queries:{ retry:(count,error) => count < 1 && !error.status,refetchOnWindowFocus:false,staleTime:15000 } } });
function StorefrontReminder() {
  return useLocation().pathname==='/'?<LoginReminderController/>:null;
}
function StartupBridge() {
  const [,animate] = useAnimate();
  useEffect(() => {
    const retry = () => { void client.resetQueries({queryKey:['settings'],exact:true}); };
    const target = window.smartmartStartup?.motionTarget();
    const controls=target && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? animate(target, {opacity:[.74,.97]}, {duration:1.6,ease:'easeInOut'}) : null;
    window.addEventListener('smartmart-startup-retry', retry);
    return () => { window.removeEventListener('smartmart-startup-retry', retry);controls?.stop(); };
  }, [animate]);
  return null;
}
function StartupReady() {
  const [opened,setOpened] = useState(false);
  useLayoutEffect(() => {
    const reveal = () => setOpened(true);
    const startup = window.smartmartStartup;
    window.addEventListener('smartmart-startup-ready',reveal);
    if (startup) startup.routeReady();
    else document.getElementById('startup-splash')?.remove();
    if (!startup || startup.isDismissed()) reveal();
    return () => window.removeEventListener('smartmart-startup-ready',reveal);
  }, []);
  return <>{opened && <StorefrontReminder/>}<Suspense fallback={null}><ShowroomUpdates/></Suspense></>;
}
class StoreErrorBoundary extends Component {
  state = { failed:false };

  static getDerivedStateFromError() { return { failed:true }; }

  componentDidCatch() { window.smartmartStartup?.routeFailed(); }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="mx-auto max-w-xl px-5 py-16" role="alert">
      <Empty title="The store could not open" description="Reload this page to try again."
        action={<button type="button" className="primary" onClick={() => window.location.reload()}>Reload</button>}/>
    </main>;
  }
}
function ApplicationRoutes() {
  const {pathname}=useLocation();
  useLayoutEffect(() => { window.smartmartTheme?.apply(); }, [pathname]);
  const routes=<Routes>
    <Route path="/" element={<Kiosk/>}/>
    <Route path="/login" element={<AccountPage key="customer-login"/>}/>
    <Route path="/register" element={<AccountPage key="customer-register" registration/>}/>
    <Route path="/admin/*" element={<Admin/>}/>
    <Route path="*" element={<Empty title="Page not found" action={<Link className="primary" to="/">Back to store</Link>}/>}/>
  </Routes>;
  return ['/','/login','/register'].includes(pathname)?<BackgroundMusic>{routes}</BackgroundMusic>:routes;
}
export default function App() {
  useAppViewport();
  return <QueryClientProvider client={client}><ThemeProvider><BrowserRouter><StoreErrorBoundary><StartupBridge/><Suspense fallback={<div className="mx-auto max-w-4xl px-5 py-16 text-center text-sm text-muted" role="status">Opening page…</div>}>
  <ApplicationRoutes/><StartupReady/></Suspense><Toasts/></StoreErrorBoundary></BrowserRouter></ThemeProvider></QueryClientProvider>;
}
