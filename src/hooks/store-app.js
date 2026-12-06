import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

const compactQuery = '(max-width: 1024px), (max-width: 1600px) and (pointer: coarse), (max-width: 1600px) and (hover: none) and (any-pointer: coarse)';
const compact = () => window.matchMedia(compactQuery).matches;
function subscribe(callback) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export function useCompactStore() {
  return useSyncExternalStore(subscribe, compact, () => false);
}

export function useAppViewport() {
  const enabled = useCompactStore();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--app-viewport', `${viewport.height}px`);
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]');
      root.toggleAttribute('data-app-keyboard', !!editing && window.innerHeight - viewport.height > 115);
    };
    update();
    viewport.addEventListener('resize', update);
    return () => {
      viewport.removeEventListener('resize', update);
      root.style.removeProperty('--app-viewport');
      root.removeAttribute('data-app-keyboard');
    };
  }, [enabled]);
}

export function useStoreNavigation(enabled, depth, dismiss) {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const requested = new URLSearchParams(location.search).get('view');
  const view = requested==='categories'||enabled&&requested==='search'?requested:'home';
  const previousLocation = useRef(location.key);
  const pendingPop = useRef(false);
  const positions = useRef({});
  const restoring = useRef(false);

  useLayoutEffect(() => {
    const changed = previousLocation.current !== location.key;
    previousLocation.current = location.key;
    if (!enabled) return;
    const level = location.state?.storeLayer || 0;
    const closedFromApp = changed && pendingPop.current;
    if (changed) pendingPop.current = false;
    if (pendingPop.current) return;
    if (!closedFromApp && changed && navigationType === 'POP' && level < depth) {
      dismiss();
      return;
    }
    if (depth > level) {
      navigate(location.pathname + location.search, { state: { ...location.state, storeLayer: depth }, preventScrollReset: true });
    }
    if (depth < level) {
      pendingPop.current = true;
      navigate(depth - level);
    }
  }, [enabled, depth, dismiss, location, navigate, navigationType]);

  useLayoutEffect(() => {
    if (!enabled) return;
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = previous; };
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled && view==='home') return;
    restoring.current = true;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, positions.current[view] || 0);
      restoring.current = false;
    });
    const remember = () => {
      if (!restoring.current && !document.body.hasAttribute('data-store-scroll-locked')) positions.current[view] = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', remember);
    };
  }, [enabled, view]);

  return {
    view,
    select: (next) => {
      if (next !== view) navigate(next === 'home' ? '/' : '/?view=' + next);
    },
  };
}

const searchesKey = 'smartmart-recent-searches';
export function recentSearches() {
  try {
    const values = JSON.parse(localStorage.getItem(searchesKey) || '[]');
    return Array.isArray(values) ? values.filter(value => typeof value === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearches(values) {
  try { localStorage.setItem(searchesKey, JSON.stringify(values)); } catch { /* Optional local history. */ }
}
