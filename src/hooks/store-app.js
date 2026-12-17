import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const compactQuery = '(max-width: 1024px), (max-width: 1180px) and (pointer: coarse)';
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
  const requested = new URLSearchParams(location.search).get('view');
  const view = requested==='categories'||enabled&&requested==='search'?requested:'home';
  const pushedDepth = useRef(0);
  const suppressPop = useRef(0);
  const depthRef = useRef(depth);
  const dismissRef = useRef(dismiss);
  const positions = useRef({});
  const restoring = useRef(false);

  depthRef.current = depth;
  dismissRef.current = dismiss;

  useEffect(() => {
    if (!enabled) return undefined;
    const onPopState = (event) => {
      if (suppressPop.current > 0) {
        suppressPop.current -= 1;
        return;
      }
      const nextLayer = Math.max(0, Number(event.state?.__storeLayer) || 0);
      pushedDepth.current = nextLayer;
      if (depthRef.current > nextLayer) {
        dismissRef.current?.();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled) {
      if (pushedDepth.current > 0) {
        const delta = pushedDepth.current;
        pushedDepth.current = 0;
        suppressPop.current += delta;
        window.history.go(-delta);
      }
      return;
    }
    while (depth > pushedDepth.current) {
      const nextLayer = pushedDepth.current + 1;
      const baseState = window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
      window.history.pushState({ ...baseState, __storeLayer: nextLayer }, '', window.location.href);
      pushedDepth.current = nextLayer;
    }
    if (depth < pushedDepth.current) {
      const delta = pushedDepth.current - depth;
      pushedDepth.current = depth;
      suppressPop.current += delta;
      window.history.go(-delta);
    }
  }, [enabled, depth]);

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
