import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function attachStoreScroll(root) {
  const lenis = new Lenis({
    autoRaf: false,
    smoothWheel: true,
    syncTouch: false,
    anchors: false,
    lerp: .14,
    stopInertiaOnNavigate: true,
    prevent: node => !!node.closest?.('dialog, .select-menu, .showroom-grid, .category-grid, .detail-related-strip, .suggestions'),
  });
  let frame = 0;
  const tick = time => {
    frame = 0;
    lenis.raf(time);
    if (lenis.isScrolling === 'smooth' && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const interrupt = () => {
    if (lenis.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  };
  const changed = new MutationObserver(records => {
    if (records.some(({ target }) => target.tagName === 'DIALOG' && target.open)) interrupt();
  });
  changed.observe(root, { subtree: true, attributes: true, attributeFilter: ['open'] });
  lenis.on('virtual-scroll', wake);
  lenis.on('scroll', ScrollTrigger.update);
  document.addEventListener('visibilitychange', interrupt);
  window.addEventListener('popstate', interrupt);
  return () => {
    cancelAnimationFrame(frame);
    changed.disconnect();
    document.removeEventListener('visibilitychange', interrupt);
    window.removeEventListener('popstate', interrupt);
    lenis.destroy();
  };
}
