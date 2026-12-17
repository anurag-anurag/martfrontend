import {
  Activity,
  ArrowLeft,
  Bell,
  Boxes,
  Camera,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Download,
  ImagePlus,
  LayoutDashboard,
  Lock,
  Package,
  Paintbrush,
  Pencil,
  Plus,
  Printer,
  Receipt,
  ScanLine,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Trash2,
  Truck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';

const MODULE_MAP = {
  revenue: { mod: 'revenue', Icon: LayoutDashboard },
  dashboard: { mod: 'revenue', Icon: LayoutDashboard },
  products: { mod: 'products', Icon: Package },
  categories: { mod: 'products', Icon: Tags },
  generation: { mod: 'products', Icon: Boxes },
  camera: { mod: 'products', Icon: Camera },
  gallery: { mod: 'products', Icon: ImagePlus },
  pos: { mod: 'pos', Icon: CreditCard },
  scanner: { mod: 'pos', Icon: ScanLine },
  sales: { mod: 'pos', Icon: Receipt },
  cash: { mod: 'pos', Icon: Wallet },
  inventory: { mod: 'inventory', Icon: Boxes },
  purchases: { mod: 'inventory', Icon: ClipboardList },
  suppliers: { mod: 'inventory', Icon: Truck },
  requests: { mod: 'requests', Icon: ClipboardList },
  customers: { mod: 'customers', Icon: Users },
  reports: { mod: 'reports', Icon: Activity },
  expenses: { mod: 'reports', Icon: Wallet },
  audit: { mod: 'reports', Icon: ClipboardList },
  settings: { mod: 'settings', Icon: Settings },
  experience: { mod: 'settings', Icon: SlidersHorizontal },
  creative: { mod: 'reports', Icon: Paintbrush },
  notifications: { mod: 'requests', Icon: Bell },
  staff: { mod: 'customers', Icon: Users },
  account: { mod: 'settings', Icon: UserRound },
  security: { mod: 'settings', Icon: Lock },
};

export function moduleForPath(path = '') {
  const clean = String(path || '').replace(/^\/admin\/?/, '').split('?')[0];
  if (!clean) return 'revenue';
  if (clean.startsWith('products') || clean.startsWith('categories') || clean.startsWith('generation')) return 'products';
  if (clean.startsWith('pos') || clean.startsWith('sales') || clean.startsWith('cash')) return 'pos';
  if (clean.startsWith('inventory') || clean.startsWith('purchases') || clean.startsWith('suppliers')) return 'inventory';
  if (clean.startsWith('requests')) return 'requests';
  if (clean.startsWith('customers') || clean.startsWith('staff')) return 'customers';
  if (clean.startsWith('reports') || clean.startsWith('expenses') || clean.startsWith('audit') || clean.startsWith('creative')) return 'reports';
  return 'settings';
}

export function AdminDockHomeIcon({ active = false, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="8" height="9" rx="2.5" fill="currentColor" fillOpacity={active ? 0.92 : 0.16} stroke="currentColor" strokeWidth="1.75" />
      <rect x="13" y="3" width="8" height="5.5" rx="2.2" fill="currentColor" fillOpacity={active ? 0.45 : 0.12} stroke="currentColor" strokeWidth="1.75" />
      <rect x="13" y="10.5" width="8" height="10.5" rx="2.5" fill="currentColor" fillOpacity={active ? 0.92 : 0.16} stroke="currentColor" strokeWidth="1.75" />
      <rect x="3" y="14" width="8" height="7" rx="2.2" fill="currentColor" fillOpacity={active ? 0.45 : 0.12} stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function AdminDockProductsIcon({ active = false, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.8L20 7.2V16.8L12 21.2L4 16.8V7.2L12 2.8Z" fill="currentColor" fillOpacity={active ? 0.26 : 0.12} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M12 11.8L20 7.4M12 11.8L4 7.4M12 11.8V21.1" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.1 5.1L16 9.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity={active ? 0.95 : 0.7} />
    </svg>
  );
}

export function AdminDockScannerIcon({ size = 23 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8V6.4C4 5.07 5.07 4 6.4 4H8.5M15.5 4H17.6C18.93 4 20 5.07 20 6.4V8M4 16V17.6C4 18.93 5.07 20 6.4 20H8.5M15.5 20H17.6C18.93 20 20 18.93 20 17.6V16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="7" y="8" width="2" height="8" rx="0.9" fill="currentColor" />
      <rect x="10.8" y="8" width="1.6" height="8" rx="0.8" fill="currentColor" fillOpacity="0.82" />
      <rect x="14" y="8" width="3" height="8" rx="1" fill="currentColor" />
    </svg>
  );
}

export function AdminDockSalesIcon({ active = false, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5.5 4.5C5.5 3.67 6.17 3 7 3H17C17.83 3 18.5 3.67 18.5 4.5V20.2L16 18.7L13.5 20.2L12 19.3L10.5 20.2L8 18.7L5.5 20.2V4.5Z" fill="currentColor" fillOpacity={active ? 0.24 : 0.12} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M8.7 13.8L11.1 11.4L13.1 13.2L15.8 9.6" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.7 7.6H12.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AdminDockMoreIcon({ active = false, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="6.8" height="6.8" rx="2.4" fill="currentColor" fillOpacity={active ? 0.92 : 0.18} stroke="currentColor" strokeWidth="1.7" />
      <rect x="13.2" y="4" width="6.8" height="6.8" rx="2.4" fill="currentColor" fillOpacity={active ? 0.42 : 0.14} stroke="currentColor" strokeWidth="1.7" />
      <rect x="4" y="13.2" width="6.8" height="6.8" rx="2.4" fill="currentColor" fillOpacity={active ? 0.42 : 0.14} stroke="currentColor" strokeWidth="1.7" />
      <circle cx="16.6" cy="16.6" r="3.4" fill="currentColor" fillOpacity={active ? 0.92 : 0.22} stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function AdminModuleTile({ module = 'settings', icon: CustomIcon, size = 18, className = '' }) {
  const entry = MODULE_MAP[module] || MODULE_MAP.settings;
  const Icon = CustomIcon || entry.Icon;
  return (
    <span className={`adm-module-tile ${className}`} data-module={entry.mod} aria-hidden="true">
      <svg className="adm-module-tile-bg" width="38" height="38" viewBox="0 0 38 38" fill="none">
        <rect x="2.5" y="2.5" width="33" height="33" rx="10" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.15" />
        <circle cx="30" cy="8" r="5" fill="currentColor" fillOpacity="0.14" />
      </svg>
      <Icon size={size} strokeWidth={2.05} />
    </span>
  );
}

export function AdminDuotoneEmblem({ module = 'revenue', size = 28 }) {
  const entry = MODULE_MAP[module] || MODULE_MAP.revenue;
  return (
    <span className="adm-duotone-emblem" data-module={entry.mod} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect x="2" y="2" width="28" height="28" rx="9" fill="currentColor" fillOpacity="0.18" />
        <rect x="5" y="5" width="22" height="22" rx="7" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      </svg>
      <entry.Icon size={Math.round(size * 0.56)} strokeWidth={2.1} className="adm-duotone-fg" />
    </span>
  );
}

export const AdminGlyphs = {
  Back: ArrowLeft,
  Chevron: ChevronRight,
  Add: Plus,
  Edit: Pencil,
  Delete: Trash2,
  Print: Printer,
  Download,
  Share: Share2,
  Sparkles,
};
