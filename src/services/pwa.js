let registered = false;

export function registerServiceWorker() {
  if (registered || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!import.meta.env?.PROD) return;
  if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/developer')) return;
  if (window.Capacitor?.isNativePlatform?.()) return;

  registered = true;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }, { once: true });
}
