import { Component,lazy,Suspense,useEffect,useLayoutEffect,useState } from 'react';
import { motion } from 'framer-motion';
import { useAnimate } from 'framer-motion/mini';
import { BrowserRouter,Link,Navigate,Route,Routes,useLocation,useNavigationType } from 'react-router-dom';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { routeMotionVariants } from './animations/motion-presets.js';
import { AppMotionProvider, useAppMotion } from './components/customer/app-motion.jsx';
import { LoginReminderController } from './hooks/login-reminder.js';
import { useAppViewport } from './hooks/store-app.js';
import { Empty,Skeleton,ThemeProvider,Toasts } from './components/ui/index.jsx';
import { SuryaSpinner } from './components/common/surya-spinner.jsx';
import { BackgroundMusic } from './components/customer/background-music.jsx';
import { StoreSkeleton } from './components/customer/storefront-visuals.jsx';
import { AdminPageLoading } from './components/admin/loading.jsx';
import { AppUpdatePrompt } from './components/customer/download-app-ui.jsx';
import { isCapacitorApp } from './services/runtime.js';
import { initNativeShell } from './services/native-app.js';
import { message } from './store/kiosk.js';
import './styles/index.css';
import './styles/store-app.css';
import './styles/admin-app.css';
import './styles/store-depth.css';
import './styles/staff-depth.css';
import './styles/select.css';
import './styles/storefront-cinematic.css';
import './styles/store-mobile-app.css';
import './styles/admin-mobile-app.css';

const Kiosk=lazy(()=>import('./pages/customer/kiosk.jsx').then(module=>({default:module.Kiosk})));
const AccountPage=lazy(()=>import('./pages/auth/customer.jsx').then(module=>({default:module.AccountPage})));
const androidBuild = import.meta.env.MODE === 'android';
const DownloadAppPage = androidBuild ? null : lazy(() => import('./pages/customer/download-app.jsx'));
const SiaLauncher = lazy(() => import('./components/customer/sia-launcher.jsx'));
const Admin = androidBuild ? null : lazy(() => import('./routes/staff.jsx'));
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
      ? animate(target, {rotateZ:[-2,0],scale:[.96,1]}, {duration:.44,ease:'easeOut'}) : null;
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
function CustomerRouteView({ location, navigationType, children }) {
  const { compact, profile } = useAppMotion();
  const direction = navigationType === 'POP' ? -1 : location.pathname === '/' ? -1 : 1;
  const variants = routeMotionVariants(direction, { compact, level: profile.level });
  return (
    <motion.div
      key={location.pathname}
      className="store-route-stage"
      variants={variants}
      initial="initial"
      animate="animate"
    >
      {children}
    </motion.div>
  );
}

function ApplicationRoutes() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { pathname } = location;
  useLayoutEffect(() => { window.smartmartTheme?.apply(); }, [pathname]);
  const nativeApp = isCapacitorApp();
  const productRoute = !androidBuild && /^\/products\/[a-f0-9]{24}\/?$/i.test(pathname);
  const customerRoute = productRoute || ['/','/login','/register','/download-app'].includes(pathname);
  const routes = <Routes location={location}>
    <Route path="/" element={<Kiosk/>}/>
    {productRoute && <Route path="/products/:productId" element={<Kiosk key={pathname}/>}/>}
    <Route path="/login" element={<AccountPage key="customer-login"/>}/>
    <Route path="/register" element={<AccountPage key="customer-register" registration/>}/>
    {!androidBuild && <Route path="/download-app" element={nativeApp ? <Navigate to="/" replace/> : <DownloadAppPage/>}/>}
    {!androidBuild && <Route path="/admin/*" element={nativeApp ? <Navigate to="/" replace/> : <Admin/>}/>}
    <Route path="*" element={nativeApp ? <Navigate to="/" replace/> : <Empty title="Page not found" action={<Link className="primary" to="/">Back to store</Link>}/>}/>
  </Routes>;
  if (!customerRoute) return routes;
  return (
    <AppMotionProvider>
      <BackgroundMusic>
        <CustomerRouteView location={location} navigationType={navigationType}>
          {routes}
        </CustomerRouteView>
        {nativeApp && <AppUpdatePrompt />}
        <Suspense fallback={null}><SiaLauncher/></Suspense>
      </BackgroundMusic>
    </AppMotionProvider>
  );
}
function RouteLoading() {
  const { pathname } = useLocation();
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return <AdminPageLoading path={pathname} shell/>;
  if (document.documentElement.dataset.portal === 'customer') return <main className="shell py-8"><StoreSkeleton count={4} label="Opening the store…"/></main>;
  return <div className="py-6" data-store-3d=""><div className="mb-2 flex justify-center"><SuryaSpinner size="sm" label="Opening page…" /></div><Skeleton variant="page" /></div>;
}
export default function App() {
  useAppViewport();
  useEffect(() => initNativeShell({
    onExitPrompt: () => message('Press back again to exit', 'information'),
  }), []);
  return <QueryClientProvider client={client}><ThemeProvider><BrowserRouter><StoreErrorBoundary><StartupBridge/><Suspense fallback={<RouteLoading/>}>
  <ApplicationRoutes/><StartupReady/></Suspense><Toasts/></StoreErrorBoundary></BrowserRouter></ThemeProvider></QueryClientProvider>;
}
