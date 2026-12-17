import { apiUrl, isCapacitorApp } from './runtime.js';
const configured = import.meta.env.VITE_SGS_TELEMETRY === 'true';
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
function trackingId(storage, name, windowMs) {
  try {
    const saved = JSON.parse(window[storage].getItem(name) || 'null');
    if (saved?.until > Date.now() && /^[a-f0-9]{32}$/.test(saved.id)) return saved.id;
    const id = randomId();
    window[storage].setItem(name, JSON.stringify({ id, until: Date.now() + windowMs }));
    return id;
  } catch { return randomId(); }
}
const utcDayMs = 86_400_000;
const nextDay = Math.floor(Date.now() / utcDayMs + 1) * utcDayMs;
const visitor = configured && window.crypto?.getRandomValues ? trackingId('localStorage', 'sgs-metric-visitor', Math.max(1, nextDay - Date.now())) : '';
const active = visitor && parseInt(visitor.slice(0, 4), 16) < 6554;
const session = active ? trackingId('sessionStorage', 'sgs-metric-tab', 30 * 60_000) : '';
let events = [], metrics = [], firstLoad = false, lastRoute = 0, clsMax = 0, cls = 0, clsStart = 0, clsLast = 0, inp = 0;
const device = () => innerWidth < 600 ? 'phone' : innerWidth < 1100 && matchMedia('(pointer: coarse)').matches ? 'tablet' : 'desktop';
const browser = () => /Chrom(?:e|ium)|Edg|CriOS/.test(navigator.userAgent) ? 'Chromium' : /Firefox|FxiOS/.test(navigator.userAgent) ? 'Firefox' : /Safari/.test(navigator.userAgent) ? 'Safari' : 'Other';

function flush() {
  if (!events.length && !metrics.length) return;
  const body = JSON.stringify({ session, visitor, device: device(), browser: browser(), events, metrics });
  events = [];
  metrics = [];
  const endpoint = apiUrl('/telemetry/browser');
  if (!isCapacitorApp() && navigator.sendBeacon?.(endpoint, new Blob([body], { type: 'application/json' }))) return;
  void fetch(endpoint, { method: 'POST', body, keepalive: true, credentials: isCapacitorApp() ? 'omit' : 'same-origin', headers: { 'Content-Type': 'application/json' } }).catch(() => {});
}

export function monitorAction(type, item) {
  if (!active) return;
  events.push({ type, ...(item && /^[a-f0-9]{24}$/.test(item) && { item }) });
  if (events.length >= 18) flush();
}
export function monitorDuration(name, value) {
  if (!active || !Number.isFinite(value) || value < 0) return;
  metrics.push({ name, value: Math.min(name === 'triangles' ? 2_000_000 : 120000, value) });
  if (metrics.length >= 24) flush();
}
export const measurementActive = () => !!active && location.pathname === '/';
function observe(type, callback, options) {
  if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return;
  try {
    const observer = new PerformanceObserver(list => list.getEntries().forEach(callback));
    observer.observe({ type, buffered: true, ...options });
    return observer;
  } catch { return undefined; }
}
export function watchStorefront() {
  if (!active) return;
  monitorAction('page');
  let lcp = 0;
  const members = typeof PerformanceObserver === 'function' ? [
    observe('paint', entry => { if (entry.name === 'first-contentful-paint') monitorDuration('fcp', entry.startTime); }),
    observe('largest-contentful-paint', entry => { lcp = entry.startTime; }),
    observe('layout-shift', entry => {
      if (entry.hadRecentInput) return;
      if (entry.startTime - clsLast >= 1000 || entry.startTime - clsStart >= 5000) { cls = 0; clsStart = entry.startTime; }
      clsLast = entry.startTime;
      cls += entry.value;
      clsMax = Math.max(clsMax, cls);
    }),
    observe('event', entry => { if (entry.interactionId) inp = Math.max(inp, entry.duration); }, { durationThreshold: 16 }),
    observe('longtask', entry => monitorDuration('longtask', entry.duration)),
  ] : [];
  const collectLoad = () => {
    if (firstLoad) return;
    firstLoad = true;
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav) { monitorDuration('ttfb', nav.responseStart); monitorDuration('navigation', nav.loadEventEnd || nav.duration); }
    const resources = performance.getEntriesByType('resource');
    const kinds = { script: 0, css: 0, image: 0 };
    for (const resource of resources) {
      if (resource.initiatorType === 'script') kinds.script += resource.duration;
      else if (resource.initiatorType === 'img') kinds.image += resource.duration;
      else if (resource.initiatorType === 'link' && /\.css(?:\?|$)/.test(resource.name)) kinds.css += resource.duration;
    }
    for (const [name, value] of Object.entries(kinds)) if (value) monitorDuration(name, value);
  };
  const finish = () => {
    collectLoad();
    if (lcp) { monitorDuration('lcp', lcp); lcp = 0; }
    if (clsMax) { monitorDuration('cls', clsMax); clsMax = 0; }
    if (inp) { monitorDuration('inp', inp); inp = 0; }
    flush();
  };
  const startup = () => monitorDuration('startup', performance.now());
  const visibility = () => { if (document.hidden) finish(); };
  const error = event => monitorAction(event.target?.tagName ? 'asset-error' : 'js-error');
  const rejection = () => monitorAction('js-error');
  const graphicsError = () => monitorAction('webgl-error');
  window.addEventListener('smartmart-startup-ready', startup, { once: true });
  window.addEventListener('pagehide', finish);
  window.addEventListener('error', error, true);
  window.addEventListener('unhandledrejection', rejection);
  document.addEventListener('webglcontextlost', graphicsError, true);
  document.addEventListener('visibilitychange', visibility);
  const timer = setInterval(() => { if (!document.hidden) { monitorAction('active'); flush(); } }, 30_000);
  return () => {
    members.forEach(observer => observer?.disconnect());
    clearInterval(timer);
    window.removeEventListener('smartmart-startup-ready', startup);
    window.removeEventListener('pagehide', finish);
    window.removeEventListener('error', error, true);
    window.removeEventListener('unhandledrejection', rejection);
    document.removeEventListener('webglcontextlost', graphicsError, true);
    document.removeEventListener('visibilitychange', visibility);
    finish();
  };
}
export function monitorStoreRoute() {
  if (!active || performance.now() - lastRoute < 100) return;
  lastRoute = performance.now();
  const start = lastRoute;
  requestAnimationFrame(() => requestAnimationFrame(() => monitorDuration('route', performance.now() - start)));
}
