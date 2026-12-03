import { lazy, Suspense, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, ArrowUpRight, Boxes, ClipboardList, CreditCard, LayoutDashboard, LogOut, Menu, Moon, Package, Receipt, Settings, Sun, Tags, Truck, Users, Wallet } from 'lucide-react';
import { Brand, Empty, Skeleton, useLogout, useTheme } from '../components/ui/index.jsx';
import { Catalogue, Categories } from '../pages/admin/catalogue.jsx';
import { Inventory, Purchases, Suppliers } from '../pages/admin/inventory.jsx';
import { Cash, Customers, POS, Sales } from '../pages/admin/pos.jsx';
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

export function Workspace({ user, store }) {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useLogout();
  const theme = useTheme();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("smartmart-sidebar") === "closed");
  const allowed = navigation.filter((page) => page[3].includes(user.role) && (!["","reports","expenses","audit"].includes(page[1]) || user.permissions?.reports !== false));
  const first = allowed[0][1];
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
    <div className="admin-layout">
      {menu && (
        <button
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={"sidebar " + (menu ? "visible " : "") + (collapsed ? "collapsed" : "")}>
        <Link to="/admin" className="sidebar-brand">
          <Brand name={store.name} logo={store.logo} />
        </Link>
        <nav aria-label="Staff navigation">
          {["Operations", "Catalogue", "Management"].map((group) => {
            const pages = allowed.filter((page) => page[4] === group);
            return pages.length ? (
              <div className="sidebar-group" key={group}>
                <p>{group}</p>
                {pages.map(([title, path, Icon]) => (
                  <NavLink
                    end
                    key={path}
                    title={title}
                    to={path ? "/admin/" + path : "/admin"}
                    onClick={() => setMenu(false)}
                  >
                    <Icon size={17} />
                    <span className="sidebar-label">{title}</span>
                  </NavLink>
                ))}
              </div>
            ) : null;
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
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="icon-button lg:hidden"
              aria-label="Open sidebar"
              onClick={() => setMenu(!menu)}
            >
              <Menu size={20} />
            </button>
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
            <span>{current}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="icon-button"
              aria-label="Toggle dark mode"
              onClick={() =>
                theme.set(
                  document.documentElement.dataset.theme === "dark"
                    ? "light"
                    : "dark",
                )
              }
            >
              <Sun className="sun-icon" size={19} />
              <Moon className="moon-icon" size={19} />
            </button>
            <Notifications user={user} store={store}/>
            <span className="staff-avatar" title={user.name}>
              <b>{user.name.slice(0, 1)}</b>
              <span>
                {user.name}
                <small>{user.role}</small>
              </span>
            </span>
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
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Component user={user} store={store} />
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
    </div>
  );
}
