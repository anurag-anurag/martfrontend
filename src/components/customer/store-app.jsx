import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock3, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { MOTION_SPRINGS } from '../../animations/motion-presets.js';
import { useSia } from '../../store/sia.js';
import {
  AppSearchIcon,
  AppSparkleIcon,
  NavAccountIcon,
  NavBagIcon,
  NavCategoriesIcon,
  NavHomeIcon,
} from './app-icons.jsx';
import { useAppMotion } from './app-motion.jsx';
import { SiaAvatar } from './sia-avatar.jsx';
import { phrase } from '../../utils/kiosk.js';

const links = [
  ['home', 'Home', 'होम', NavHomeIcon],
  ['categories', 'Browse', 'श्रेणियाँ', NavCategoriesIcon],
  ['sia', 'Ask SIA', 'SIA से पूछें', null],
  ['cart', 'Cart', 'बैग', NavBagIcon],
  ['account', 'You', 'आप', NavAccountIcon],
];

export function StoreAppNav({ active, canBrowse, canShop, count, locale, accountInitial = '', accountName = '', onSelect }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const { profile, haptic } = useAppMotion();
  const siaOpened = useSia((s) => s.opened);
  const siaVoice = useSia((s) => s.voiceState);
  const available = links.filter(([key]) =>
    key === 'home' || key === 'account' || key === 'sia' || (canBrowse && (key !== 'cart' || canShop)),
  );
  const animatePill = profile.level !== 'reduced';
  return <nav className="store-app-nav" aria-label={t('Shopping navigation', 'खरीदारी नेविगेशन')}>
    {available.map(([key, en, hi, Icon]) => {
      const label = t(en, hi);
      if (key === 'sia') {
        const siaActive = siaOpened || ['listening', 'starting', 'speaking'].includes(siaVoice);
        return (
          <button
            key={key}
            type="button"
            data-nav="sia"
            data-no-ripple="true"
            data-sia-active={siaActive || undefined}
            className="store-nav-sia"
            aria-label={t('Ask SIA shopping assistant', 'SIA शॉपिंग सहायक से पूछें')}
            aria-expanded={siaOpened}
            onClick={() => {
              haptic('light');
              useSia.getState().open();
            }}
          >
            <span className="store-nav-sia-orb" aria-hidden="true">
              <span className="store-nav-sia-ring" />
              <span className="store-nav-sia-core">
                <SiaAvatar compact state={['listening', 'speaking'].includes(siaVoice) ? siaVoice : 'idle'} />
              </span>
              <span className="store-nav-sia-sparkle"><AppSparkleIcon size={10} /></span>
            </span>
            <span>{label}</span>
          </button>
        );
      }
      const isCurrent = active === key;
      const ariaLabel = key === 'cart'
        ? t('Shopping bag', 'खरीदारी बैग') + ' ' + count
        : key === 'account' && accountName
          ? `${accountName} · ${label}`
          : label;
      return <button key={key} type="button" data-nav={key} aria-current={isCurrent ? 'page' : undefined}
        aria-label={ariaLabel}
        onClick={() => { haptic('selection'); onSelect(key); }}>
        <motion.span className="store-app-nav-icon"
          animate={animatePill ? { scale: isCurrent ? 1.06 : 1, y: isCurrent ? -1 : 0 } : undefined}
          transition={MOTION_SPRINGS.snappy}>
          {isCurrent && (animatePill
            ? <motion.span layoutId="store-nav-pill" className="store-app-nav-pill" transition={MOTION_SPRINGS.snappy} aria-hidden="true" />
            : <span className="store-app-nav-pill" aria-hidden="true" />)}
          {key === 'account' && accountInitial
            ? <span className="store-nav-initial" aria-hidden="true">{accountInitial}</span>
            : <Icon active={isCurrent} size={23} />}
          <AnimatePresence>
            {key === 'cart' && count > 0 && (
              <motion.b key={count}
                initial={animatePill ? { scale: 0.65, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.65, opacity: 0 }}
                transition={MOTION_SPRINGS.badge}>
                {count > 99 ? '99+' : count}
              </motion.b>
            )}
          </AnimatePresence>
        </motion.span>
        <span>{label}</span>
      </button>;
    })}
  </nav>;
}

function useSearchPlaceholder(hints, locale, rotate) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!rotate || hints.length < 2) return;
    const timer = setInterval(() => { if (!document.hidden) setIndex(current => (current + 1) % hints.length); }, 2800);
    return () => clearInterval(timer);
  }, [hints.length, rotate]);
  const hint = hints[index % hints.length];
  return rotate && hint ? phrase(locale, `Search for "${hint}"`, `"${hint}" खोजें…`) : phrase(locale, 'Search products…', 'उत्पाद खोजें…');
}

export function StoreSearchInput({ hints, locale, rotate, ...input }) {
  const placeholder = useSearchPlaceholder(hints, locale, rotate);
  return <input {...input} placeholder={placeholder}/>;
}

export function StoreSearchLaunch({ hints, locale, rotate, onClick, className = '' }) {
  const placeholder = useSearchPlaceholder(hints, locale, rotate);
  return <button type="button" className={className ? `store-search-launch ${className}` : 'store-search-launch'} aria-label={phrase(locale, 'Search products', 'उत्पाद खोजें')} onClick={onClick}>
    <AppSearchIcon size={19}/><span aria-hidden="true">{placeholder}</span>
  </button>;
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

export function StoreConnection({ locale, onRefresh }) {
  const { isOnline, justReconnected } = useAppMotion();
  if (isOnline && !justReconnected) return null;
  if (!isOnline) {
    return <p className="store-offline" role="status"><WifiOff size={17}/>
      {phrase(locale, 'You’re offline. Showing loaded details; reconnect for live stock & checkout.', 'आप ऑफ़लाइन हैं। सहेजी गई जानकारी दिख रही है; लाइव स्टॉक के लिए फिर कनेक्ट करें।')}
    </p>;
  }
  return <div className="store-reconnect" role="status">
    <Wifi size={16}/>
    <span>{phrase(locale, 'Back online', 'फ़िर से ऑनलाइन')}</span>
    {onRefresh && (
      <button type="button" className="text-button" onClick={onRefresh}>
        <RefreshCw size={14}/>{phrase(locale, 'Refresh', 'रीफ़्रेश करें')}
      </button>
    )}
  </div>;
}
