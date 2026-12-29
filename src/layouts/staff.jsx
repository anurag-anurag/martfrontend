import { Fragment, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useDepthMotion } from '../animations/staff-depth-motion.js';
import { useAnimationQuality } from '../hooks/use-animation-quality.js';
import { Activity, ArrowLeft, ArrowUpRight, Boxes, ChevronDown, ChevronRight, ClipboardList, CreditCard, Home, LayoutDashboard, LogOut, Menu, Moon, Package, Paintbrush, Receipt, ScanLine, Search, Settings, Sun, Tags, Truck, UserRound, Users, Wallet, X } from 'lucide-react';
import { Brand, BrandLogo, Dialog, Empty, useLogout, useTheme } from '../components/ui/index.jsx';
import { AdminAppHeader } from '../components/admin/app-header.jsx';
import { AdminPageLoading } from '../components/admin/loading.jsx';
import { api, imageFor, parameters, price } from '../services/api.js';
import {
  AdminDockHomeIcon,
  AdminDockMoreIcon,
  AdminDockProductsIcon,
  AdminDockSalesIcon,
  AdminDockScannerIcon,
  AdminModuleTile,
  moduleForPath,
} from '../components/admin/admin-icons.jsx';
import { useCompactAdmin } from '../components/admin/shared.jsx';
import { triggerHaptic } from '../services/platform.js';
import { isNativeAdmin } from '../services/admin-native.js';
import { AdminApplicationRelease } from '../components/admin/application-release.jsx';
import { message } from '../store/kiosk.js';
import { Catalogue, Categories } from '../pages/admin/catalogue.jsx';
import { Inventory, Purchases, Suppliers } from '../pages/admin/inventory.jsx';
import { Cash, POS, Sales } from '../pages/admin/pos.jsx';
import { Customers } from '../pages/admin/customers.jsx';
import { Audit, Expenses, SettingsPage } from '../pages/admin/settings.jsx';
import { Staff } from '../pages/admin/staff.jsx';
import { Notifications } from '../components/admin/notifications.jsx';
import { PullToRefresh } from '../components/customer/pull-to-refresh.jsx';
import { MorePage } from '../pages/admin/more.jsx';
import { StepGuide } from '../components/common/step-guide.jsx';

const Overview = lazy(() =>
  import("../pages/admin/analytics.jsx").then((module) => ({ default: module.Overview })),
);

const Reports = lazy(() =>
  import("../pages/admin/analytics.jsx").then((module) => ({ default: module.Reports })),
);

const managers = ["Owner", "Admin"];

const sellers = [...managers, "Cashier"];

const stock = [...managers, "Inventory Manager"];
const CreativeStudio = lazy(() => import('../pages/admin/creative-studio.jsx'));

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
  ['Creative Studio', 'creative-studio', Paintbrush, managers, 'Management', CreativeStudio],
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
  ['Store experience', ['creative-studio','settings/customer-experience','settings']],
];
const desktopGroups=[
  ['Product tools',Boxes,['categories','inventory','suppliers','purchases','generation']],
  ['Sales & reports',Receipt,['sales','cash','reports','expenses','audit']],
  ['Settings',Settings,['creative-studio','settings','settings/customer-experience','staff']],
];
const primaryRoutes=['','products','customers','pos','requests'];

function canRefreshAdmin(target) {
  return !document.documentElement.hasAttribute('data-app-keyboard') &&
    !target.closest('[data-keyboard], [data-native-pos-draft], [contenteditable], [role="listbox"], .pos-products, .bill-items');
}

export function Workspace({ user, store }) {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const logout = useLogout();
  const theme = useTheme();
  const compact = useCompactAdmin();
  const native = isNativeAdmin();
  const client = useQueryClient();
  const RefreshContainer = native ? PullToRefresh : Fragment;
  const refreshWorkspace = useCallback(async () => {
    if (navigator.onLine === false) throw new Error('Offline');
    triggerHaptic('light');
    await Promise.all([
      client.invalidateQueries({ queryKey: ['admin'] }, { throwOnError: true }),
      client.invalidateQueries({ queryKey: ['settings'] }, { throwOnError: true }),
    ]);
  }, [client]);
  const [sheet, setSheet] = useState(() => !native && new URLSearchParams(location.search).get('app') === 'download' ? 'profile' : '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [tabletMenu, setTabletMenu] = useState(false);
  const workspaceRef=useRef(null);
  const scrollPositions=useRef(new Map());
  const scrollKey=location.pathname+(native ? location.search : '');
  const scrollNavigation=native ? navigationType : '';
  useLayoutEffect(()=>{
    const frame=requestAnimationFrame(()=>window.scrollTo({top:scrollNavigation==='POP' ? scrollPositions.current.get(scrollKey)||0 : 0,behavior:'instant'}));
    return ()=>{
      if(native&&!document.body.hasAttribute('data-store-scroll-locked'))scrollPositions.current.set(scrollKey,window.scrollY);
      cancelAnimationFrame(frame);
    };
  },[native,scrollNavigation,scrollKey]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (compact) root.setAttribute('data-admin-mobile', 'true');
    else root.removeAttribute('data-admin-mobile');
    window.smartmartTheme?.apply();
    return () => {
      if (!/^\/admin(?:\/|$)/i.test(window.location.pathname)) {
        root.removeAttribute('data-admin-mobile');
      }
    };
  }, [compact]);
  const quality = useAnimationQuality(store.experience);
  useDepthMotion(workspaceRef, quality);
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
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem("smartmart-sidebar-width"));
    return saved >= 185 && saved <= 380 ? saved : 235;
  });
  const startResize = (event) => {
    if (collapsed) return;
    event.preventDefault();
    const startX = event.clientX;
    const startW = sidebarWidth;
    const onMove = (moveEvent) => {
      const next = Math.max(185, Math.min(380, Math.round(startW + (moveEvent.clientX - startX))));
      setSidebarWidth(next);
    };
    const onUp = (upEvent) => {
      const finalW = Math.max(185, Math.min(380, Math.round(startW + (upEvent.clientX - startX))));
      setSidebarWidth(finalW);
      localStorage.setItem("smartmart-sidebar-width", String(finalW));
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  const allowed = useMemo(()=>navigation.filter((page) => page[3].includes(user.role) && (!["","reports","expenses","audit"].includes(page[1]) || user.permissions?.reports !== false)),[user.role,user.permissions?.reports]);
  const first = allowed[0][1];
  const pages = useMemo(()=>allowed.map(page => page[1]),[allowed]);
  const dock = managers.includes(user.role)
    ? [
        ['Home', '', LayoutDashboard],
        ['Products', 'products', Package],
        ['POS', 'pos', ScanLine],
        native ? ['Inventory', 'inventory', Boxes] : ['Sales', 'sales', Receipt],
      ]
    : user.role === 'Inventory Manager'
      ? [
          ['Products', 'products', Package],
          ['Inventory', 'inventory', Boxes],
          ['Purchases', 'purchases', ClipboardList],
          ['Categories', 'categories', Tags],
        ]
      : [
          ['Home', first, Home],
          ['Requests', 'requests', ClipboardList],
          ['POS', 'pos', ScanLine],
          ['Sales', 'sales', Receipt],
        ];
  const dockLinks = dock.filter(([,path],index) => pages.includes(path) && dock.findIndex(([,entry])=>entry===path)===index);
  const toggleTheme = () => {
    triggerHaptic('selection');
    theme.set(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  };
  const current = location.pathname === '/admin/more'
    ? 'More'
    : allowed.find((page) => "/admin" + (page[1] ? "/" + page[1] : "") === location.pathname)?.[0] || "Workspace";
  const primaryDockPaths = useMemo(() => new Set([...dockLinks.map(([, path]) => workspacePath(path)), '/admin/more']), [dockLinks]);
  const isInternalScreen = compact && !primaryDockPaths.has(location.pathname);
  const canLeave = useCallback(() => {
    const pos = workspaceRef.current?.dataset.nativePosDraft;
    if (!native || !pos) return true;
    if (pos === 'saving') { message('Wait for billing to finish.', 'warning'); return false; }
    return window.confirm('Leave this bill and clear its unsaved items?');
  }, [native]);
  useEffect(() => {
    if (!native) return;
    const back = event => {
      if (tabletMenu) { setTabletMenu(false); event.preventDefault(); }
      else if (!canLeave()) event.preventDefault();
    };
    window.addEventListener('surya-admin-back', back);
    return () => window.removeEventListener('surya-admin-back', back);
  }, [native, tabletMenu, canLeave]);
  const goBack = () => {
    if (!canLeave()) return;
    triggerHaptic('selection');
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate('/admin' + (first ? '/' + first : ''), { replace: true });
  };
  const openSearch = () => {
    triggerHaptic('selection');
    setSearchOpen(true);
  };
  const signout = async (to = "/admin/login") => {
    if (!canLeave()) return;
    try {
      await logout();
      navigate(to, { replace: true });
    } catch {
      /* Error is shown by logout. */
    }
  };
  return (
    <div
      className="admin-layout admin-app"
      data-store-3d={native ? undefined : ''}
      data-admin-native={native || undefined}
      data-admin-compact={compact ? 'true' : undefined}
      data-motion={quality.resolved === 'disabled' ? 'off' : 'on'}
      data-quality={quality.resolved}
      ref={workspaceRef}
      style={{ '--sidebar-w': sidebarWidth + 'px' }}
      onKeyDown={event=>{if(event.key==='Escape')setTabletMenu(false);}}
      onClickCapture={event=>{
        const link=event.target.closest?.('a[href^="/admin"]');
        if(native&&link&&new URL(link.href).pathname!==location.pathname&&!canLeave()) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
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
        {!collapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            title="Drag to resize sidebar (double-click to reset)"
            className="sidebar-resizer hidden lg:block"
            onPointerDown={startResize}
            onDoubleClick={() => {
              setSidebarWidth(235);
              localStorage.removeItem("smartmart-sidebar-width");
            }}
          />
        )}
      </aside>
      <div className="admin-content">
        {native ? <AdminAppHeader workspace title={current} subtitle={store.name} leading={<>
          {isInternalScreen ? <button type="button" className="icon-button" aria-label="Back" onClick={goBack}><ArrowLeft size={20}/></button>
            : <Link to={workspacePath(first)} className="admin-header-logo" aria-label={store.name+' workspace'}><BrandLogo variant="symbol" name={store.name} logo={store.logo}/></Link>}
          <button type="button" className="icon-button" aria-label="Search store" onClick={openSearch}><Search size={18}/></button>
        </>} trailing={<>
          <button type="button" className="icon-button" aria-label="Profile" onClick={()=>setSheet('profile')}><UserRound size={19}/></button>
          <Notifications user={user} store={store} pages={pages}/>
        </>}/> : <header className="admin-header">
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
            {isInternalScreen ? (
              <>
                <button type="button" className="adm-mobile-back" aria-label="Back" onClick={goBack}>
                  <ArrowLeft size={19} />
                </button>
                <div className="adm-header-title-stack">
                  <strong>{current}</strong>
                  <small>{store.name}</small>
                </div>
              </>
            ) : compact ? (
              <>
                <Link to="/admin" aria-label={store.name + ' workspace'}><Brand small name={store.name} logo={store.logo}/></Link>
              </>
            ) : (
              <>
                <Link to="/admin" className={collapsed ? '' : 'lg:hidden'} aria-label={store.name + ' workspace'}><Brand small name={store.name} logo={store.logo}/></Link>
                <span className="admin-header-page">{current}</span>
              </>
            )}
          </div>
          <div className="admin-header-tools">
            {compact && (
              <button
                type="button"
                className="icon-button adm-header-search"
                aria-label="Search store"
                title="Search tools, products & bills"
                onClick={openSearch}
              >
                <Search size={18} />
              </button>
            )}
            <button
              className="icon-button admin-theme-button"
              aria-label="Toggle dark mode"
              onClick={toggleTheme}
            >
              <Sun className="sun-icon" size={18} />
              <Moon className="moon-icon" size={18} />
            </button>
            <button type="button" className="admin-profile-button staff-avatar rounded-xl px-2 py-1 hover:bg-tint" aria-label="Profile" title={`${user.name} · ${user.role}`} onClick={()=>setSheet('profile')}>
              <b><UserRound size={18}/></b>
              <span className="text-left">
                <strong className="block text-xs font-bold text-ink">{user.name}</strong>
                <small className="block text-[11px] font-medium text-muted">{user.role}</small>
              </span>
            </button>
            <button className="icon-button admin-tablet-menu" aria-label={tabletMenu?'Close sidebar':'Open sidebar'} aria-expanded={tabletMenu} aria-controls="staff-sidebar" onClick={()=>setTabletMenu(!tabletMenu)}><Menu size={19}/></button>
            <Notifications user={user} store={store} pages={pages}/>
          </div>
        </header>}
        {native&&<AdminApplicationRelease />}
        <RefreshContainer {...(native ? { enabled:true, onRefresh:refreshWorkspace, canStart:canRefreshAdmin } : {})}>
        <Suspense fallback={<AdminPageLoading path={location.pathname}/>}>
          <Routes>
            {!!first && (
              <Route index element={<Navigate to={first} replace />} />
            )}
            <Route
              path="more"
              element={
                <MorePage
                  user={user}
                  store={store}
                  navigation={navigation}
                  pages={pages}
                  onToggleTheme={toggleTheme}
                  onSignOut={signout}
                />
              }
            />
            {allowed.map(([title, path, , , , Component]) => (
              <Route
                key={title}
                path={path || undefined}
                index={!path}
                element={
                  <motion.div
                    key={location.pathname}
                    initial={quality.resolved === 'disabled' ? false : compact ? { opacity: 0.72, x: navigationType === 'POP' ? -16 : 16 } : (quality.gsap ? { opacity: .84, y: 9, rotateX: -2.5, transformPerspective: 1200 } : false)}
                    animate={quality.resolved === 'disabled' ? undefined : compact ? { opacity: 1, x: 0 } : (quality.gsap ? { opacity: 1, y: 0, rotateX: 0, transitionEnd: { transform: 'none' } } : undefined)}
                    transition={{ duration: compact ? 0.22 : 0.25, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Component user={user} store={store} pages={pages} quality={quality}/>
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
        </RefreshContainer>
      </div>
      <nav className="admin-dock" aria-label="Quick navigation">
        {dockLinks.map(([label,path,Icon])=>{
          const navModule = path === 'products' ? 'products' : path === 'pos' ? 'pos' : path === 'sales' ? 'sales' : 'home';
          return (
            <NavLink
              key={label}
              to={workspacePath(path)}
              end
              data-dock-item={navModule}
              className={path === 'pos' ? 'adm-dock-pos' : undefined}
              onClick={() => triggerHaptic('selection')}
            >
              {({ isActive }) => (
                <>
                  <span className="adm-dock-icon">
                    {path === 'pos' ? (
                      <span className="adm-pos-scanner-badge" aria-hidden="true">
                        <AdminDockScannerIcon size={23} />
                        <span className="adm-pos-scan-beam" />
                      </span>
                    ) : path === '' ? (
                      <AdminDockHomeIcon active={isActive} size={22} />
                    ) : path === 'products' ? (
                      <AdminDockProductsIcon active={isActive} size={22} />
                    ) : path === 'sales' ? (
                      <AdminDockSalesIcon active={isActive} size={22} />
                    ) : (
                      <Icon size={21} strokeWidth={isActive ? 2.2 : 1.85} />
                    )}
                  </span>
                  <span>{path === 'pos' ? 'Bill · Scan' : label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <NavLink to="/admin/more" end data-dock-item="more" onClick={() => triggerHaptic('selection')}>
          {({ isActive }) => (
            <>
              <span className="adm-dock-icon"><AdminDockMoreIcon active={isActive} size={22} /></span>
              <span>More</span>
            </>
          )}
        </NavLink>
      </nav>
      {searchOpen && (
        <AdminSearchDialog
          allowed={allowed}
          pages={pages}
          store={store}
          compact={compact}
          onNavigate={target => { setSearchOpen(false); navigate(target); }}
          onClose={() => setSearchOpen(false)}
        />
      )}
      {sheet&&<Dialog fixedHeader fullscreenMobile={compact} backLabel="Back" className={compact?'admin-sheet admin-menu-sheet':'admin-menu-dialog'} title={sheet==='profile'?'Profile':'More'} onClose={()=>setSheet('')}>
        {sheet==='more'&&moreGroups.map(([title,paths])=>{
          const links=paths.map(path=>allowed.find(page=>page[1]===path)).filter(Boolean);
          return links.length>0&&<section className="admin-menu-group" key={title}>
            <h3>{title}</h3>
            {links.map(([label,path,Icon])=><NavLink key={path} end to={workspacePath(path)} onClick={()=>setSheet('')}><AdminModuleTile module={moduleForPath(path)} icon={Icon} size={16} className="size-8 rounded-lg"/><span>{label}</span><ChevronRight size={16}/></NavLink>)}
          </section>;
        })}
        <section className="admin-menu-group">
          {sheet==='more'&&<h3>Account</h3>}
          <div className="admin-menu-identity"><UserRound size={20}/><div><strong>{user.name}</strong><small>{user.role}</small></div></div>
          <button type="button" aria-label="Toggle dark mode" onClick={toggleTheme}><Moon size={18}/><span>Appearance ({document.documentElement.classList.contains('dark') ? 'Dark' : 'Light'})</span><ChevronRight size={16}/></button>
          {!native&&<button type="button" onClick={()=>signout('/')}><ArrowUpRight size={18}/><span>Sign out to kiosk</span><ChevronRight size={16}/></button>}
          <button type="button" onClick={()=>signout()}><LogOut size={18}/><span>Sign out</span><ChevronRight size={16}/></button>
          {!native&&sheet==='profile'&&<AdminApplicationRelease profileOpen />}
        </section>
      </Dialog>}
      <AdminStepGuide pathname={location.pathname} hidden={!!sheet} />
    </div>
  );
}

function AdminStepGuide({ pathname, hidden }) {
  const section = pathname.replace(/^\/admin\/?/, '');
  const stepMap = {
    '': [
      { id: 'go-pos', target: '.quick-actions a[href="/admin/pos"], .sidebar a[href="/admin/pos"], .admin-dock a[href="/admin/pos"]', title: 'Open Point of sale to bill customers', description: 'Click New bill or Point of sale to scan items and issue bills.' },
      { id: 'go-products', target: '.quick-actions a[href="/admin/products"], .sidebar a[href="/admin/products"], .admin-dock a[href="/admin/products"]', title: 'Manage Products & Shades', description: 'Add products with smart name auto-fill and shade swatches.' },
    ],
    products: [
      { id: 'add-prod', target: '.admin-page-actions button.primary, main button.primary', title: 'Click + Add product', description: 'Open product creator — type the name to auto-fill details and add shade swatches.' },
      { id: 'search-prod', target: '.admin-content .search input', title: 'Search or filter products', description: 'Find products by name, SKU, brand, or use the category filter.' },
    ],
    pos: [
      { id: 'scan-pos', target: '.admin-content .search input, .admin-content input[placeholder*="Search"]', title: 'Scan barcode or search product', description: 'Scan a product barcode to add an item, or use Scan pass barcode to open a customer order.' },
      { id: 'bill-pos', target: '.admin-content button.primary', title: 'Choose payment & Complete sale', description: 'Select Cash/UPI/Card and complete sale.' },
    ],
    sales: [
      { id: 'search-sales', target: '[data-guide="sales-search"], .admin-content .search input', title: 'Search by Invoice or Mobile number', description: 'Enter the SM- invoice number, customer phone digits (7905520344), or buyer name.' },
    ],
    requests: [
      { id: 'req-lookup', target: '.admin-content .search input, .admin-content button.primary', title: 'Retrieve customer QR request', description: 'Enter or scan the customer’s shopping pass code to load their bag into POS.' },
    ],
    inventory: [
      { id: 'inv-stock', target: '.admin-content button.primary, .admin-content .search input', title: 'Track batches & adjust stock', description: 'Add stock movements or inspect batches nearing expiry.' },
    ],
    purchases: [
      { id: 'pur-add', target: '.admin-content button.primary', title: 'Record supplier purchase', description: 'Select supplier and purchased items to update batch stock.' },
    ],
    customers: [
      { id: 'cust-add', target: '.admin-content button.primary, .admin-content .search input', title: 'Search or register customer', description: 'Track customer bills, phone numbers, and ledger balances.' },
    ],
  };

  const steps = stepMap[section] || [
    { id: 'nav-back', target: '.sidebar, .admin-dock', title: 'Navigate workspace tools', description: 'Switch between POS, Sales history, Products, Inventory, and Store settings.' },
  ];

  return (
    <StepGuide
      triggerKey={pathname}
      hidden={hidden}
      activeId={steps[0]?.id}
      steps={steps}
    />
  );
}

function AdminSearchDialog({ allowed, pages, store, compact, onNavigate, onClose }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const trimmed = query.trim();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (trimmed.length < 2 || !pages.includes('products')) {
      setProducts([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api('/admin/products?' + parameters({ q: trimmed, limit: 8 }), { signal: controller.signal });
        setProducts(res?.items || []);
      } catch (err) {
        if (err.name !== 'AbortError') setProducts([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, pages]);

  const lower = trimmed.toLowerCase();
  const matchingModules = allowed
    .filter(([label, path]) => !lower || label.toLowerCase().includes(lower) || path.toLowerCase().includes(lower))
    .slice(0, lower ? 8 : 10);

  return (
    <Dialog fixedHeader fullscreenMobile={compact} backLabel="Back" className={compact?'admin-sheet':''} title="Search store" onClose={onClose}>
      <div className="grid gap-3">
        <div className="search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            aria-label="Search tools, products, SKU or invoice"
            placeholder="Search tools, products, SKU, invoice..."
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          {query && (
            <button type="button" className="icon-button size-8" aria-label="Clear search" onClick={() => { setQuery(''); inputRef.current?.focus(); }}>
              <X size={15} />
            </button>
          )}
        </div>

        {trimmed.length >= 2 && pages.includes('sales') && (
          <button
            type="button"
            className="adm-search-shortcut"
            onClick={() => { triggerHaptic('selection'); onNavigate('/admin/sales?invoice=' + encodeURIComponent(trimmed)); }}
          >
            <AdminModuleTile module="pos" icon={Receipt} size={17} />
            <span className="min-w-0 flex-1 text-start">
              <strong className="block truncate text-sm">Find bill "{trimmed}"</strong>
              <small className="block text-xs text-muted">Search in Sales &amp; returns</small>
            </span>
            <ChevronRight size={16} className="text-muted" />
          </button>
        )}

        {trimmed.length >= 2 && pages.includes('products') && (
          <section className="adm-more-group">
            <h3>Products {loading ? '· Searching...' : products.length ? `(${products.length})` : ''}</h3>
            {products.length ? (
              <div className="adm-more-list">
                {products.map(item => (
                  <button
                    key={item._id}
                    type="button"
                    className="adm-more-row"
                    onClick={() => { triggerHaptic('selection'); onNavigate('/admin/products?product=' + encodeURIComponent(item._id)); }}
                  >
                    <img src={imageFor(item)} alt="" className="size-9 rounded-lg bg-elevated object-contain p-0.5" />
                    <span className="min-w-0">
                      <span className="block truncate">{item.name}</span>
                      <small className="truncate">{item.sku} · {price(item.price, store?.currency || 'INR')}</small>
                    </span>
                    <ChevronRight size={16} className="text-muted" />
                  </button>
                ))}
              </div>
            ) : !loading && <p className="px-1 text-xs text-muted">No matching products found.</p>}
          </section>
        )}

        {matchingModules.length > 0 && (
          <section className="adm-more-group">
            <h3>{trimmed ? 'Matching tools' : 'Workspace tools'}</h3>
            <div className="adm-more-list">
              {matchingModules.map(([label, path, Icon]) => (
                <button
                  key={path || 'dashboard'}
                  type="button"
                  className="adm-more-row"
                  onClick={() => { triggerHaptic('selection'); onNavigate(workspacePath(path)); }}
                >
                  <AdminModuleTile module={moduleForPath(path)} icon={Icon} size={17} />
                  <span>{label}</span>
                  <ChevronRight size={16} className="text-muted" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </Dialog>
  );
}
