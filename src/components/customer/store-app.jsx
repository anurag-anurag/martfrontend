import { useEffect, useState } from 'react';
import { Clock3, House, LayoutGrid, Search, ShoppingBag, UserRound, WifiOff } from 'lucide-react';
import { phrase } from '../../utils/kiosk.js';

const links = [
  ['home', 'Home', 'होम', House],
  ['categories', 'Categories', 'श्रेणियाँ', LayoutGrid],
  ['search', 'Search', 'खोजें', Search],
  ['cart', 'Cart', 'बैग', ShoppingBag],
  ['account', 'Account', 'खाता', UserRound],
];

export function StoreAppNav({ active, canBrowse, canShop, count, locale, onSelect }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const available = links.filter(([key]) => key === 'home' || key === 'account' || (canBrowse && (key !== 'cart' || canShop)));
  return <nav className="store-app-nav" aria-label={t('Shopping navigation', 'खरीदारी नेविगेशन')}>
    {available.map(([key, en, hi, Icon]) => {
      const label = t(en, hi);
      return <button key={key} type="button" aria-current={active === key ? 'page' : undefined}
        aria-label={key === 'cart' ? t('Shopping bag', 'खरीदारी बैग') + ' ' + count : label}
        onClick={() => onSelect(key)}>
        <span className="store-app-nav-icon"><Icon size={20} strokeWidth={1.8}/>
          {key === 'cart' && count > 0 && <b>{count > 99 ? '99+' : count}</b>}
        </span>
        <span>{label}</span>
      </button>;
    })}
  </nav>;
}

export function SearchHistory({ terms, locale, onSearch, onClear }) {
  const t = (en, hi) => phrase(locale, en, hi);
  if (!terms.length) return null;
  return <section className="store-recent-searches" aria-label={t('Recent searches', 'हाल की खोजें')}>
    <header><h2>{t('Recent searches', 'हाल की खोजें')}</h2>
      <button type="button" className="text-button" onClick={onClear}>{t('Clear history', 'इतिहास साफ़ करें')}</button>
    </header>
    <div>{terms.map(term => <button type="button" key={term} className="secondary" onClick={() => onSearch(term)}>
      <Clock3 size={16}/><span>{term}</span>
    </button>)}</div>
  </section>;
}

export function StoreConnection({ locale }) {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  if (online) return null;
  return <p className="store-offline" role="status"><WifiOff size={17}/>
    {phrase(locale, 'You’re offline. Reconnect to update stock or continue shopping.', 'आप ऑफ़लाइन हैं। स्टॉक या खरीदारी के लिए फिर से कनेक्ट करें।')}
  </p>;
}
