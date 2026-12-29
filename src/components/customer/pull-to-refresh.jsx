import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { phrase } from '../../utils/kiosk.js';
import { useAppMotion } from './app-motion.jsx';

const THRESHOLD = 68;
const MAX_PULL = 104;
const COOLDOWN_MS = 4000;

export function PullToRefresh({ enabled = false, locale = 'en', onRefresh, canStart, children }) {
  const { haptic, isOnline } = useAppMotion();
  const containerRef = useRef(null);
  const indicatorRef = useRef(null);
  const iconRef = useRef(null);
  const pullState = useRef(null);
  const lastRunAt = useRef(0);
  const running = useRef(false);
  const [phase, setPhase] = useState('idle');
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const pullYRef = useRef(0);

  const paintIndicator = (px) => {
    const height = refreshing ? 40 : Math.min(44, px);
    if (indicatorRef.current) {
      indicatorRef.current.style.height = `${height}px`;
      indicatorRef.current.style.opacity = `${Math.min(1, height / 28)}`;
    }
    if (iconRef.current && !refreshing) {
      iconRef.current.style.transform = `rotate(${Math.min(270, px * 3)}deg)`;
    }
  };

  const runRefresh = async () => {
    if (running.current || !onRefresh) return;
    if (!navigator.onLine && !isOnline) {
      setFailed(true);
      setPhase('idle');
      return;
    }
    const now = Date.now();
    if (now - lastRunAt.current < COOLDOWN_MS) {
      setPhase('idle');
      return;
    }
    lastRunAt.current = now;
    running.current = true;
    setFailed(false);
    setRefreshing(true);
    setPhase('refreshing');
    haptic('light');
    try {
      await onRefresh();
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setRefreshing(false);
      pullYRef.current = 0;
      paintIndicator(0);
      setPhase('idle');
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!enabled || !el) return undefined;

    const onTouchStart = (event) => {
      if (refreshing) return;
      if (event.touches.length !== 1) { resetPull(); return; }
      if (window.scrollY > 2) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target;
      if (!target || target.closest('input, textarea, select, [data-zoomed="true"], .product-viewer-canvas, .sia-dock, .carousel-media, .category-grid, .catalog-toolbar, [data-no-pull="true"]')) return;
      if (canStart && !canStart(target)) return;
      const touch = event.touches[0];
      pullState.current = { startX: touch.clientX, startY: touch.clientY, active: false, target };
    };

    const resetPull = () => {
      pullState.current = null;
      pullYRef.current = 0;
      paintIndicator(0);
      setPhase('idle');
    };

    const onTouchMove = (event) => {
      const state = pullState.current;
      if (!state) return;
      if (event.touches.length !== 1) { resetPull(); return; }
      const touch = event.touches[0];
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;
      if (!state.active) {
        if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
          pullState.current = null;
          return;
        }
        if (dy > 16 && window.scrollY <= 1) {
          state.active = true;
        } else if (dy < -6) {
          pullState.current = null;
          return;
        } else {
          return;
        }
      }
      const damped = dy > 0 ? Math.min(MAX_PULL, Math.round(dy * 0.45)) : 0;
      pullYRef.current = damped;
      paintIndicator(damped);
      const nextPhase = damped >= THRESHOLD ? 'ready' : damped > 6 ? 'pulling' : 'idle';
      setPhase(prev => (prev === nextPhase ? prev : nextPhase));
    };

    const onTouchEnd = (event) => {
      if (event.touches.length) { resetPull(); return; }
      const state = pullState.current;
      pullState.current = null;
      if (!state?.active) {
        if (pullYRef.current !== 0) {
          pullYRef.current = 0;
          paintIndicator(0);
          setPhase('idle');
        }
        return;
      }
      const reached = pullYRef.current >= THRESHOLD && window.scrollY <= 2 &&
        !document.querySelector('dialog[open]') && (!canStart || canStart(state.target));
      if (reached) {
        pullYRef.current = 44;
        paintIndicator(44);
        void runRefresh();
      } else {
        pullYRef.current = 0;
        paintIndicator(0);
        setPhase('idle');
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', resetPull, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', resetPull);
    };
  }, [enabled, refreshing, isOnline, canStart, onRefresh]);

  const ready = phase === 'ready';
  const showIndicator = phase !== 'idle' || refreshing;
  const label = refreshing
    ? phrase(locale, 'Updating…', 'अपडेट हो रहा है…')
    : ready
      ? phrase(locale, 'Release to refresh', 'रीफ़्रेश के लिए छोड़ें')
      : phrase(locale, 'Pull to refresh', 'रीफ़्रेश के लिए नीचे खींचें');

  return (
    <div ref={containerRef} className="pull-refresh-slot">
      {showIndicator && (
        <div
          ref={indicatorRef}
          className="pull-refresh-indicator"
          data-state={refreshing ? 'refreshing' : ready ? 'ready' : 'pulling'}
          style={{ height: refreshing ? '40px' : `${Math.min(44, pullYRef.current)}px`, opacity: refreshing ? 1 : Math.min(1, pullYRef.current / 28) }}
          role="status"
          aria-live="polite"
        >
          <span ref={iconRef} className="inline-flex">
            <RefreshCw size={15} aria-hidden="true" />
          </span>
          <span>{label}</span>
        </div>
      )}
      {failed && (
        <div className="pull-refresh-error" role="status">
          <span>{phrase(locale, 'Could not refresh right now.', 'अभी रीफ़्रेश नहीं हो सका।')}</span>
          <button type="button" className="text-button" onClick={() => void runRefresh()}>
            {phrase(locale, 'Retry', 'पुनः प्रयास करें')}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
