import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Sparkles, X } from 'lucide-react';

function findTargetElement(selector) {
  if (!selector || typeof document === 'undefined') return null;
  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    try {
      const candidates = document.querySelectorAll(part);
      for (const node of candidates) {
        const rect = node.getBoundingClientRect();
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 10 &&
          rect.top < window.innerHeight - 10 &&
          rect.right > 10 &&
          rect.left < window.innerWidth - 10
        ) {
          return node;
        }
      }
    } catch {
      /* ignore invalid selector */
    }
  }
  return null;
}

/**
 * Contextual, action-triggered tooltip + pointing arrow anchored directly at the
 * active control during scrolling, typing, focusing, or workflow transitions.
 */
export function StepGuide({
  steps = [],
  activeId,
  triggerKey = '',
  locale = 'en',
  hidden = false,
}) {
  const [awake, setAwake] = useState(false);
  const [box, setBox] = useState(null);
  const shownIdsRef = useRef(new Set());
  const activeShownRef = useRef('');
  const hideTimer = useRef(null);
  const lastScrollY = useRef(typeof window !== 'undefined' ? window.scrollY : 0);

  const step = useMemo(() => {
    if (!steps.length) return null;
    if (activeId) {
      const match = steps.find((s) => s.id === activeId);
      if (match) return match;
    }
    return steps[0];
  }, [steps, activeId]);

  const pulseWake = useCallback((duration = 5200) => {
    if (hidden || !step?.id || shownIdsRef.current.has(step.id)) return;
    shownIdsRef.current.add(step.id);
    activeShownRef.current = step.id;
    setAwake(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setAwake(false), duration);
  }, [hidden, step?.id]);

  // Wake once per unshown step when active workflow step shifts dynamically
  useEffect(() => {
    if (!hidden && triggerKey !== '') {
      pulseWake(5200);
    }
    return () => clearTimeout(hideTimer.current);
  }, [activeId, triggerKey, hidden, pulseWake]);

  // Wake once per unshown step on scroll or input interaction
  useEffect(() => {
    if (hidden) {
      setAwake(false);
      return undefined;
    }
    const onScroll = () => {
      if (Math.abs(window.scrollY - lastScrollY.current) > 45) {
        lastScrollY.current = window.scrollY;
        pulseWake(4800);
      }
    };
    const onInteract = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.closest?.('.search, .card-photo-add, .bag-button')) {
        pulseWake(5200);
      }
    };
    const onPointerDown = (event) => {
      if (!event.target?.closest?.('.inline-tip-close')) setAwake(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onInteract, true);
    document.addEventListener('input', onInteract, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onInteract, true);
      document.removeEventListener('input', onInteract, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [hidden, pulseWake]);

  const measure = useCallback(() => {
    if (!awake || hidden || !step?.target || activeShownRef.current !== step.id || document.querySelector('dialog[open]') || document.querySelector('.suggestions')) {
      setBox(null);
      return;
    }
    const target = findTargetElement(step.target);
    if (!target) {
      setBox(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    const maxW = Math.min(276, window.innerWidth - 20);
    const preferBelow = rect.top < 118;
    const targetCenterX = rect.left + rect.width / 2;
    const left = Math.max(10, Math.min(window.innerWidth - maxW - 10, targetCenterX - maxW / 2));
    let top = preferBelow
      ? Math.min(window.innerHeight - 96, rect.bottom + 12)
      : Math.max(10, rect.top - 12);
    const toastRect = document.querySelector('.toast-stack')?.getBoundingClientRect();
    if (
      preferBelow &&
      toastRect &&
      toastRect.width > 0 &&
      left + maxW > toastRect.left - 8 &&
      left < toastRect.right + 8 &&
      top < toastRect.bottom + 10
    ) {
      top = Math.min(window.innerHeight - 96, toastRect.bottom + 10);
    }
    const arrowOffset = Math.max(18, Math.min(maxW - 18, targetCenterX - left));

    setBox({
      left,
      top,
      width: maxW,
      preferBelow,
      arrowOffset,
      targetLeft: rect.left,
      targetTop: rect.top,
      targetWidth: rect.width,
      targetHeight: rect.height,
    });
  }, [awake, hidden, step]);

  useEffect(() => {
    if (!awake || hidden) {
      setBox(null);
      return undefined;
    }
    const raf = requestAnimationFrame(measure);
    const interval = setInterval(measure, 750);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [awake, hidden, measure]);

  if (!box || !step) return null;

  const ArrowIcon = box.preferBelow ? ArrowUp : ArrowDown;

  return createPortal(
    <div className="step-guide-layer" aria-hidden="true">
      <div
        className="step-guide-beacon"
        style={{
          left: `${Math.max(4, box.targetLeft - 4)}px`,
          top: `${Math.max(4, box.targetTop - 4)}px`,
          width: `${box.targetWidth + 8}px`,
          height: `${box.targetHeight + 8}px`,
        }}
      />
      <div
        className={'inline-tip-bubble ' + (box.preferBelow ? 'tip-below' : 'tip-above')}
        style={{
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          '--tip-arrow-x': `${box.arrowOffset}px`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[.68rem] font-bold text-[#faca59]">
            <ArrowIcon size={12} />
            <Sparkles size={11} />
            <span>{step.title}</span>
          </span>
          <button
            type="button"
            className="inline-tip-close"
            aria-label={locale === 'hi' ? 'सुझाव बंद करें' : 'Dismiss suggestion'}
            onClick={() => {
              shownIdsRef.current.add(step.id);
              setAwake(false);
            }}
          >
            <X size={12} />
          </button>
        </div>
        <p className="inline-tip-desc">{step.description}</p>
      </div>
    </div>,
    document.body,
  );
}
