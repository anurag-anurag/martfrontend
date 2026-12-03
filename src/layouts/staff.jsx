import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, ArrowUpRight, Boxes, ChevronDown, ChevronRight, ClipboardList, CreditCard, Ellipsis, Home, LayoutDashboard, LogOut, Menu, Moon, Package, Receipt, Settings, Sun, Tags, Truck, UserRound, Users, Wallet } from 'lucide-react';
import { Brand, Dialog, Empty, Skeleton, useLogout, useTheme } from '../components/ui/index.jsx';
import { Catalogue, Categories } from '../pages/admin/catalogue.jsx';
import { Inventory, Purchases, Suppliers } from '../pages/admin/inventory.jsx';
import { Cash, POS, Sales } from '../pages/admin/pos.jsx';
import { Customers } from '../pages/admin/customers.jsx';
import { Audit, Expenses, SettingsPage } from '../pages/admin/settings.jsx';
import { Staff } from '../pages/admin/staff.jsx';
import { Notifications } from '../components/admin/notifications.jsx';

const Overview = lazy(() =>
  import("../pages/admin/analytics.jsx").then((module) => ({ default: module.Overview })),
);

const Reports = lazy(() =>
  import("../pages/admin/analytics.jsx").then((module) => ({ default: module.Reports })),
);

const managers = ["Owner", "Admin"];

const sellers = [...managers, "Cashier"];

const stock = [...managers, "Inventory Manager"];

import { Generation } from '../pages/admin/generation.jsx';
import { RequestsPage } from '../pages/admin/requests.jsx';
import { CustomerExperience } from '../pages/admin/customer-experience.jsx';

const navigation = [
  ["Dashboard", "", LayoutDashboard, managers, "Operations", Overview],
  ['Customer Experience','settings/customer-experience',Settings,[...stock,'Cashier'],'Operations',CustomerExperience],
  ["Point of sale", "pos", CreditCard, sellers, "Operations", POS],
  ["Shopping requests", "requests", ClipboardList, sellers, "Operations", RequestsPage],
  ["Sales & returns", "sales", Receipt, sellers, "Operations", Sales],
  ["Products", "products", Package, stock, "Catalogue", Catalogue],
  ["3D generation", "generation", Boxes, stock, "Catalogue", Generation],
  ["Categories", "categories", Tags, stock, "Catalogue", Categories],
  ["Inventory", "inventory", Boxes, stock, "Catalogue", Inventory],
  ["Suppliers", "suppliers", Truck, stock, "Catalogue", Suppliers],
  ["Purchases", "purchases", ClipboardList, stock, "Catalogue", Purchases],
  ["Customers", "customers", Users, sellers, "Operations", Customers],
  ["Daily cash", "cash", Wallet, sellers, "Operations", Cash],
  ["Reports", "reports", Activity, managers, "Management", Reports],
  ["Expenses", "expenses", Wallet, managers, "Management", Expenses],
  ["Audit trail", "audit", ClipboardList, managers, "Management", Audit],
  ["Staff", "staff", Users, ["Owner"], "Management", Staff],
  [
    "Store settings",
    "settings",
    Settings,
    managers,
    "Management",
    SettingsPage,
  ],
];

const workspacePath = path => path ? '/admin/' + path : '/admin';
const moreGroups = [
  ['Store management', ['products','categories','inventory','suppliers','purchases','generation','staff']],
  ['Business', ['','pos','sales','requests','customers','cash','reports','expenses','audit']],
  ['Store experience', ['settings/customer-experience','settings']],
];
const desktopGroups=[
  ['Product tools',Boxes,['categories','inventory','suppliers','purchases','generation']],
  ['Sales & reports',Receipt,['sales','cash','reports','expenses','audit']],
  ['Settings',Settings,['settings','settings/customer-experience','staff']],
];
const primaryRoutes=['','products','customers','pos','requests'];

export function Workspace({ user, store }) {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useLogout();
  const theme = useTheme();
  const [sheet, setSheet] = useState('');
  const [tabletMenu, setTabletMenu] = useState(false);
  const workspaceRef=useRef(null);
  useLayoutEffect(()=>{
    const frame=requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));
    return ()=>cancelAnimationFrame(frame);
  },[location.pathname]);
  const reduceMotion = useReducedMotion();
  useEffect(()=>{
    const workspace=workspaceRef.current;
    const viewport=window.visualViewport;
    if(!viewport)return;
    const update=()=>{
      const keyboard=viewport.scale===1&&innerHeight-viewport.height>140;
      workspace.toggleAttribute('data-keyboard',keyboard);
      workspace.style.setProperty('--admin-viewport',viewport.height+'px');
    };
    viewport.addEventListener('resize',update);
    update();
    return ()=>viewport.removeEventListener('resize',update);
  },[]);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("smartmart-sidebar") === "closed");
  const allowed = useMemo(()=>navigation.filter((page) => page[3].includes(user.role) && (!["","reports","expenses","audit"].includes(page[1]) || user.permissions?.reports !== false)),[user.role,user.permissions?.reports]);
  const first = allowed[0][1];
  const pages = useMemo(()=>allowed.map(page => page[1]),[allowed]);
  const dock = managers.includes(user.role)
    ? [['Home','',LayoutDashboard],['Products','products',Package],['Billing','pos',Receipt],['Customers','customers',Users]]
    : [['Home',first,Home],['Products','products',Package],['Billing','pos',Receipt],['Requests','requests',ClipboardList]];
  const dockLinks = dock.filter(([,path],index) => pages.includes(path) && dock.findIndex(([,entry])=>entry===path)===index);
  const toggleTheme = () => theme.set(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  const current =
    allowed.find(
      (page) => "/admin" + (page[1] ? "/" + page[1] : "") === location.pathname,
    )?.[0] || "Workspace";
  const signout = async (to = "/admin/login") => {
    try {
      await logout();
      navigate(to, { replace: true });
    } catch {
      /* Error is shown by logout. */
    }
  };
  return (
    <div className="admin-layout admin-app" ref={workspaceRef} onKeyDown={event=>{if(event.key==='Escape')setTabletMenu(false);}}>
      <aside id="staff-sidebar" className={"sidebar " + (collapsed ? "collapsed" : "")} data-tablet-expanded={tabletMenu||undefined}>
        <Link to="/admin" className="sidebar-brand">
          <Brand name={store.name} logo={store.logo} />
        </Link>
        <nav aria-label="Staff navigation">
          <div className="sidebar-group">
            {primaryRoutes.map(path=>allowed.find(page=>page[1]===path)).filter(Boolean).map(([title,path,Icon])=>
              <NavLink key={path} end title={title} to={workspacePath(path)} onClick={()=>setTabletMenu(false)}><Icon size={17}/><span className="sidebar-label">{title}</span></NavLink>)}
          </div>
          {desktopGroups.map(([label,GroupIcon,paths])=>{
            const links=paths.map(path=>allowed.find(page=>page[1]===path)).filter(Boolean);
            const selected=links.some(([,path])=>workspacePath(path)===location.pathname);
            return links.length>0&&(
              <details className="sidebar-group sidebar-disclosure" key={label} open={selected||undefined}>
                <summary title={label}><GroupIcon size={17}/><span className="sidebar-label">{label}</span><ChevronDown size={14} className="sidebar-label"/></summary>
                {links.map(([title, path, Icon]) => (
                  <NavLink
                    end
                    key={path}
                    title={title}
                    to={workspacePath(path)}
                    onClick={()=>setTabletMenu(false)}
                  >
                    <Icon size={17} />
                    <span className="sidebar-label">{title}</span>
                  </NavLink>
                ))}
              </details>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <button title="Sign out to kiosk" onClick={() => signout("/")}>
            <ArrowUpRight size={17} /> <span className="sidebar-label">Sign out to kiosk</span>
          </button>
          <button title="Sign out" onClick={() => signout()}>
            <LogOut size={17} /> <span className="sidebar-label">Sign out</span>
          </button>
        </div>
      </aside>
      <div className="admin-content">
        <header className="admin-header">
          <div className="admin-header-brand">
            <button
              className="icon-button hidden lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => {
                setCollapsed(!collapsed);
                localStorage.setItem("smartmart-sidebar", collapsed ? "open" : "closed");
              }}
            >
              <Menu size={20} />
            </button>
            <Link to="/admin" aria-label={store.name + ' workspace'}><Brand small name={store.name} logo={store.logo}/></Link>
            <span className="admin-header-page">{current}</span>
          </div>
          <div className="admin-header-tools">
            <button
              className="icon-button admin-theme-button"
              aria-label="Toggle dark mode"
              onClick={toggleTheme}
            >
              <Sun className="sun-icon" size={19} />
              <Moon className="moon-icon" size={19} />
            </button>
            <button className="icon-button admin-profile-button" aria-label="Profile" title={user.name} onClick={()=>setSheet('profile')}><UserRound size={19}/></button>
            <button className="icon-button admin-tablet-menu" aria-label={tabletMenu?'Close sidebar':'Open sidebar'} aria-expanded={tabletMenu} aria-controls="staff-sidebar" onClick={()=>setTabletMenu(!tabletMenu)}><Menu size={20}/></button>
            <Notifications user={user} store={store} pages={pages}/>
          </div>
        </header>
        <Suspense fallback={<Skeleton count={3} />}>
          <Routes>
            {!!first && (
              <Route index element={<Navigate to={first} replace />} />
            )}
            {allowed.map(([title, path, , , , Component]) => (
              <Route
                key={title}
                path={path || undefined}
                index={!path}
                element={
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Component user={user} store={store} pages={pages}/>
                  </motion.div>
                }
              />
            ))}
            {Object.entries({'notifications':'notifications','branding':'branding','customer-shopping':'shopping'}).map(([old,section])=><Route key={old} path={'settings/'+old} element={<Navigate replace to={'/admin/settings/customer-experience?section='+section}/>}/>)}
            <Route
              path="*"
              element={
                <Empty
                  title="This page is unavailable for your account"
                  action={
                    <Link className="primary" to="/admin">
                      Back to workspace
                    </Link>
                  }
                />
              }
            />
          </Routes>
        </Suspense>
      </div>
      <nav className="admin-dock" aria-label="Quick navigation">
        {dockLinks.map(([label,path,Icon])=><NavLink key={label} to={workspacePath(path)} end><Icon size={20}/><span>{label}</span></NavLink>)}
        <button type="button" aria-haspopup="dialog" aria-expanded={sheet==='more'} onClick={()=>setSheet('more')}><Ellipsis size={21}/><span>More</span></button>
      </nav>
      {sheet&&<Dialog fixedHeader className="admin-sheet admin-menu-sheet" title={sheet==='profile'?'Profile':'More'} onClose={()=>setSheet('')}>
        {sheet==='more'&&moreGroups.map(([title,paths])=>{
          const links=paths.map(path=>allowed.find(page=>page[1]===path)).filter(Boolean);
          return links.length>0&&<section className="admin-menu-group" key={title}>
            <h3>{title}</h3>
            {links.map(([label,path,Icon])=><NavLink key={path} end to={workspacePath(path)} onClick={()=>setSheet('')}><Icon size={18}/><span>{label}</span><ChevronRight size={16}/></NavLink>)}
          </section>;
        })}
        <section className="admin-menu-group">
          {sheet==='more'&&<h3>Account</h3>}
          <div className="admin-menu-identity"><UserRound size={20}/><div><strong>{user.name}</strong><small>{user.role}</small></div></div>
          <button type="button" aria-label="Toggle dark mode" onClick={toggleTheme}><Moon size={18}/><span>Change theme</span><ChevronRight size={16}/></button>
          <button type="button" onClick={()=>signout('/')}><ArrowUpRight size={18}/><span>Sign out to kiosk</span><ChevronRight size={16}/></button>
          <button type="button" onClick={()=>signout()}><LogOut size={18}/><span>Sign out</span><ChevronRight size={16}/></button>
        </section>
      </Dialog>}
    </div>
  );
}
