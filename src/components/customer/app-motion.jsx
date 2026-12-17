import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { resolveMotionProfile } from '../../animations/motion-presets.js';
import { useCompactStore } from '../../hooks/store-app.js';
import { useAnimationQuality } from '../../hooks/use-animation-quality.js';
import { subscribeAppLifecycle, subscribeNetworkStatus, triggerHaptic } from '../../services/platform.js';

const AppMotionContext = createContext({
  quality: 'high',
  profile: resolveMotionProfile('high'),
  compact: false,
  isOnline: true,
  justReconnected: false,
  haptic: () => false,
});

export function useAppMotion() {
  return useContext(AppMotionContext);
}

const INTERACTIVE_SELECTOR = [
  '.kiosk button',
  '.kiosk .showroom-card',
  '.kiosk .showroom-cat',
  '.kiosk .shade-swatch',
  '.kiosk .store-chip',
  '.kiosk .store-app-nav button',
  '.auth-page button',
  '.sia-dock button',
].join(', ');

export function AppMotionProvider({ policy = {}, children }) {
  const quality = useAnimationQuality(policy);
  const compact = useCompactStore();
  const profile = useMemo(() => resolveMotionProfile(quality.resolved, { compact }), [quality.resolved, compact]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [justReconnected, setJustReconnected] = useState(false);
  const reconnectTimer = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motionLevel = profile.level;
    root.dataset.appCompact = compact ? '1' : '0';
    return () => {
      delete root.dataset.motionLevel;
    };
  }, [profile.level, compact]);

  useEffect(() => {
    let wasOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
    const stopNetwork = subscribeNetworkStatus((online) => {
      setIsOnline(online);
      if (online && wasOffline) {
        setJustReconnected(true);
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = setTimeout(() => setJustReconnected(false), 4500);
      }
      wasOffline = !online;
    });
    const stopLife = subscribeAppLifecycle(({ active }) => {
      document.documentElement.dataset.appBackground = active ? '0' : '1';
    });
    return () => {
      stopNetwork();
      stopLife();
      clearTimeout(reconnectTimer.current);
    };
  }, []);

  // Keep focused form inputs clear of soft mobile keyboards without scrolling desktop pages.
  useEffect(() => {
    if (!compact || !window.visualViewport) return undefined;
    const ensureVisible = () => {
      const el = document.activeElement;
      if (!el || !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      if (!el.closest('.kiosk, .auth-page, .sia-dock')) return;
      requestAnimationFrame(() => {
        try {
          el.scrollIntoView({ block: 'center', behavior: profile.level === 'reduced' ? 'auto' : 'smooth' });
        } catch {
          // Older browsers may reject options object
          el.scrollIntoView();
        }
      });
    };
    const onResize = () => {
      if (document.documentElement.dataset.appKeyboard === '1') ensureVisible();
    };
    document.addEventListener('focusin', ensureVisible);
    window.visualViewport.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('focusin', ensureVisible);
      window.visualViewport.removeEventListener('resize', onResize);
    };
  }, [compact, profile.level]);

  // Delegated light haptic selection on customer interactive taps (zero DOM mutation on scroll touch).
  useEffect(() => {
    if (!profile.enableHaptics) return undefined;
    let startX = 0;
    let startY = 0;
    let activeTarget = null;

    const onPointerDown = (event) => {
      if (event.button > 0) return;
      const target = event.target?.closest?.(INTERACTIVE_SELECTOR);
      if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
      if (target.closest('.admin-layout')) return;
      activeTarget = target;
      startX = event.clientX;
      startY = event.clientY;
    };

    const onPointerUp = (event) => {
      if (!activeTarget) return;
      const moved = Math.hypot(event.clientX - startX, event.clientY - startY);
      const target = activeTarget;
      activeTarget = null;
      if (moved > 12) return;
      if (target.matches('.primary, .store-cart-checkout, .store-quick-add')) {
        triggerHaptic('light', { enabled: profile.enableHaptics });
      } else if (target.matches('.store-app-nav button, .shade-swatch, .detail-size-pill, .store-chip, .detail-stepper-btn, .stepper button')) {
        triggerHaptic('selection', { enabled: profile.enableHaptics });
      }
    };

    const onCancel = () => { activeTarget = null; };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointercancel', onCancel, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onCancel);
    };
  }, [profile.enableHaptics]);

  const haptic = useMemo(
    () => (kind = 'selection') => triggerHaptic(kind, { enabled: profile.enableHaptics }),
    [profile.enableHaptics],
  );

  const value = useMemo(
    () => ({ quality, profile, compact, isOnline, justReconnected, haptic }),
    [quality, profile, compact, isOnline, justReconnected, haptic],
  );

  return (
    <AppMotionContext.Provider value={value}>
      <MotionConfig reducedMotion={profile.level === 'reduced' ? 'always' : 'user'}>
        {children}
      </MotionConfig>
    </AppMotionContext.Provider>
  );
}
