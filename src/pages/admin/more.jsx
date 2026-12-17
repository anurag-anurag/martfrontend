import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, ChevronRight, Lock, LogOut, Moon, Palette, Sun } from 'lucide-react';
import { AdminModuleTile, moduleForPath } from '../../components/admin/admin-icons.jsx';
import { triggerHaptic } from '../../services/platform.js';

export function MorePage({ user, store, navigation, pages, onToggleTheme, onSignOut }) {
  const isDark = document.documentElement.classList.contains('dark');
  const groups = [
    {
      title: 'Store management',
      paths: ['products', 'categories', 'inventory', 'suppliers', 'purchases', 'generation', 'staff'],
    },
    {
      title: 'Business',
      paths: ['', 'pos', 'requests', 'sales', 'customers', 'cash', 'reports', 'expenses', 'audit'],
    },
    {
      title: 'Configuration',
      paths: ['settings', 'settings/customer-experience', 'creative-studio'],
    },
  ];
  const initial = (user?.name || 'S').trim().charAt(0).toUpperCase();
  return (
    <div className="mx-auto grid max-w-3xl gap-4 p-3 sm:p-5">
      <section className="adm-more-page" aria-label="Workspace menu">
        <div className="adm-more-profile">
          <span className="adm-more-profile-avatar" aria-hidden="true">{initial}</span>
          <div className="min-w-0 flex-1">
            <strong>{user.name}</strong>
            <small>{user.role} · {store.name}</small>
          </div>
        </div>

        {groups.map(group => {
          const items = group.paths
            .filter(path => pages.includes(path))
            .map(path => navigation.find(entry => entry[1] === path))
            .filter(Boolean);
          if (!items.length) return null;
          return (
            <section className="adm-more-group" key={group.title}>
              <h3>{group.title}</h3>
              <div className="adm-more-list">
                {items.map(([label, path, Icon]) => (
                  <Link
                    key={path || 'dashboard'}
                    to={path ? `/admin/${path}` : '/admin'}
                    className="adm-more-row"
                    onClick={() => triggerHaptic('selection')}
                  >
                    <AdminModuleTile module={moduleForPath(path)} icon={Icon} size={18} />
                    <span>{label}</span>
                    <ChevronRight size={17} className="text-muted" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

        <section className="adm-more-group">
          <h3>Appearance &amp; Account</h3>
          <div className="adm-more-list">
            <button type="button" className="adm-more-row" onClick={() => { triggerHaptic('light'); onToggleTheme(); }}>
              <AdminModuleTile module="settings" icon={isDark ? Moon : Sun} size={18} />
              <span>
                Appearance: {isDark ? 'Dark' : 'Light'}
                <small>Switch between light and dark mode</small>
              </span>
              <Palette size={17} className="text-muted" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="adm-more-row"
              onClick={() => { triggerHaptic('selection'); document.querySelector('.admin-header .notice-button')?.click(); }}
            >
              <AdminModuleTile module="requests" icon={Bell} size={18} />
              <span>
                Notifications
                <small>Alerts, low stock and shopping requests</small>
              </span>
              <ChevronRight size={17} className="text-muted" aria-hidden="true" />
            </button>
            {pages.includes('settings') && (
              <Link to="/admin/settings" className="adm-more-row">
                <AdminModuleTile module="settings" icon={Lock} size={18} />
                <span>
                  Security &amp; Preferences
                  <small>Access controls and backup management</small>
                </span>
                <ChevronRight size={17} className="text-muted" aria-hidden="true" />
              </Link>
            )}
            <button type="button" className="adm-more-row" onClick={() => { triggerHaptic('light'); onSignOut('/'); }}>
              <AdminModuleTile module="pos" icon={ArrowUpRight} size={18} />
              <span>Sign out to kiosk</span>
              <ChevronRight size={17} className="text-muted" aria-hidden="true" />
            </button>
            <button type="button" className="adm-more-row text-danger" onClick={() => { triggerHaptic('medium'); onSignOut(); }}>
              <AdminModuleTile module="requests" icon={LogOut} size={18} />
              <span>Sign out</span>
              <ChevronRight size={17} className="text-muted" aria-hidden="true" />
            </button>
          </div>
        </section>
      </section>
    </div>
  );
}
