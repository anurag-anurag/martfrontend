import { triggerHaptic } from '../services/platform.js';

let activeFlyCount = 0;

/**
 * Lightweight GPU-composited fly-to-bag animation powered by Web Animations API
 * so customer bundles never have to download or parse GSAP/ScrollTrigger.
 */
export function flyToBag(sourceOrRect, quality, imageUrl = '') {
  if (!sourceOrRect) return;
  if (quality?.resolved === 'disabled' || quality?.resolved === 'low') {
    triggerHaptic('success', { enabled: quality?.resolved !== 'disabled' });
    return;
  }
  if (activeFlyCount >= 2) return;

  const target =
    document.querySelector('.store-app-nav [data-nav="cart"]') ||
    document.querySelector('.bag-button:not([hidden])');
  if (!target) {
    triggerHaptic('success');
    return;
  }

  const start = typeof sourceOrRect.getBoundingClientRect === 'function'
    ? sourceOrRect.getBoundingClientRect()
    : sourceOrRect;
  const end = target.getBoundingClientRect();
  if (!start?.width || !end?.width) return;

  const startCx = start.left + start.width / 2;
  const startCy = start.top + start.height / 2;
  const endCx = end.left + end.width / 2;
  const endCy = end.top + end.height / 2;

  const useThumb = Boolean(imageUrl) && !imageUrl.endsWith('/media/daily.svg');
  const node = document.createElement(useThumb ? 'img' : 'span');
  if (useThumb) {
    node.src = imageUrl;
    node.alt = '';
    node.className = 'fly-cart-thumb';
    node.style.left = `${startCx - 22}px`;
    node.style.top = `${startCy - 22}px`;
  } else {
    node.className = 'fly-cart-dot';
    node.style.left = `${startCx}px`;
    node.style.top = `${startCy}px`;
  }
  node.setAttribute('aria-hidden', 'true');
  document.body.appendChild(node);
  activeFlyCount += 1;

  const anim = node.animate?.(
    [
      { transform: 'translate3d(0,0,0) scale(1)', opacity: 0.96 },
      { transform: `translate3d(${(endCx - startCx) * 0.5}px, ${Math.min(0, (endCy - startCy) * 0.4) - 18}px, 0) scale(0.72)`, opacity: 0.88, offset: 0.48 },
      { transform: `translate3d(${endCx - startCx}px, ${endCy - startCy}px, 0) scale(0.32)`, opacity: 0.18 },
    ],
    { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
  );
  const finish = () => {
    node.remove();
    activeFlyCount = Math.max(0, activeFlyCount - 1);
    triggerHaptic('success');
    target.animate?.(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.08)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      { duration: 180, easing: 'ease-out' },
    );
  };
  if (anim) anim.onfinish = finish;
  else setTimeout(finish, 340);
}
