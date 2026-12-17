import { useEffect } from 'react';
import gsap from 'gsap';

export function useDepthMotion(rootRef, quality) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !quality?.gsap) return undefined;

    let entrance = null;
    const observer = new MutationObserver(changes => {
      const opening = changes.find(({ target }) => target.matches?.('dialog[open]'))?.target;
      const frame = opening?.querySelector('.dialog-frame, .dialog-body');
      if (!frame) return;
      entrance?.revert();
      entrance = gsap.from(frame, {
        y: 12,
        opacity: .76,
        duration: .22,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    });
    observer.observe(root, { attributes: true, attributeFilter: ['open'], subtree: true });

    let active;
    const touched = new Set();
    const reset = () => {
      if (!active) return;
      const { element, rotateX, rotateY } = active;
      active = null;
      rotateX.tween.kill();
      rotateY.tween.kill();
      gsap.to(element, {
        rotationX: 0,
        rotationY: 0,
        duration: .24,
        ease: 'power2.out',
        clearProps: 'transform',
        onComplete: () => touched.delete(element),
      });
    };
    const move = event => {
      if (event.pointerType !== 'mouse') return;
      const element = event.target.closest?.('.admin-overview-metric, .admin-quick-actions a');
      if (!element) {
        reset();
        return;
      }
      if (active?.element !== element) {
        reset();
        gsap.killTweensOf(element, 'rotationX,rotationY');
        gsap.set(element, { transformPerspective: 950 });
        touched.add(element);
        const settings = { duration: .26, ease: 'power2.out' };
        active = { element, rotateX: gsap.quickTo(element, 'rotationX', settings), rotateY: gsap.quickTo(element, 'rotationY', settings) };
      }
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      active.rotateX(gsap.utils.clamp(-4, 4, (0.5 - y) * 8));
      active.rotateY(gsap.utils.clamp(-5, 5, (x - 0.5) * 10));
    };
    if (quality.tilt3d) {
      root.addEventListener('pointermove', move, { passive: true });
      root.addEventListener('pointerleave', reset);
    }
    return () => {
      observer.disconnect();
      entrance?.revert();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', reset);
      for (const element of touched) {
        gsap.killTweensOf(element, 'rotationX,rotationY');
        gsap.set(element, { clearProps: 'transform' });
      }
    };
  }, [rootRef, quality?.gsap, quality?.tilt3d]);
}
