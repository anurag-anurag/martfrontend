import { create } from 'zustand';

const fresh = () => ({ messages: [], memory: {}, pending: false, status: '', cartAction: null, draft: '', last: null, videoRequest: null, guideTopic: null, guideOpen: false });
export const useSia = create(set => ({
  ...fresh(), opened: false, minimized: false, voiceState: 'idle', language: 'auto', expanded: false, settingsOpen: false,
  autoNavigate: true, autoSpeak: false, autoSend: false, recognitionLocale: 'auto', voice: '', rate: 1, volume: 1,
  open: () => set({ opened: true, minimized: false }),
  close: () => set({ opened: false, minimized: false, voiceState: 'idle', settingsOpen: false, cartAction: null }),
  minimize: () => set({ opened: false, minimized: true, settingsOpen: false, cartAction: null }),
  clear: () => set({ ...fresh(), voiceState: 'idle' }),
}));

let registration;
let contextProduct;
let queued;
let timeout;

export function registerSiaStorefront(bridge) {
  registration = bridge;
  if (queued) {
    clearTimeout(timeout);
    const { action, resolve, reject } = queued;
    queued = null;
    Promise.resolve().then(() => bridge.act(action)).then(resolve, reject);
  }
  return () => { if (registration === bridge) registration = null; };
}
export function setSiaProduct(selection) {
  contextProduct = selection;
  return () => { if (contextProduct === selection) contextProduct = null; };
}
export function getSiaContext(includeCart = false) {
  const context = registration?.context(includeCart) || {};
  return { ...context, ...(contextProduct ? { selected: contextProduct } : {}) };
}
export function cancelSiaAction() {
  clearTimeout(timeout);
  queued?.reject(new Error('The store action was cancelled.'));
  queued = null;
}
const oid = /^[\da-f]{24}$/i;
const targets = new Set(['home', 'categories', 'search', 'product', 'bag', 'offers', 'login', 'register', 'profile', 'bills', 'recent', 'list', 'favourites', 'theme', 'viewer', 'video', 'support']);
export async function runSiaAction(action, navigate, pathname) {
  if (!action || !['navigate', 'cart'].includes(action.kind) || (action.id !== undefined && !oid.test(action.id))) throw new Error('This store action is unavailable.');
  if (action.kind === 'navigate') {
    if (!targets.has(action.target)) throw new Error('This store section is unavailable.');
    if (action.target === 'login' || action.target === 'register') {
      navigate('/' + action.target);
      return;
    }
    if (action.target === 'home' && pathname !== '/') { navigate('/'); return; }
    if (action.target === 'theme' && !['light', 'dark'].includes(action.theme)) throw new Error('Choose a light or dark theme.');
    if (['product', 'viewer', 'video'].includes(action.target) && !action.id) throw new Error('Choose a product first.');
    if (action.target === 'video' && (!['open', 'play', 'pause', 'mute', 'unmute', 'close'].includes(action.command) ||
      typeof action.variant !== 'string' || action.variant.length > 80)) throw new Error('This video control is unavailable.');
    if ([action.category, action.subcategory].some(value => value !== undefined && !oid.test(value))) throw new Error('This category is unavailable.');
  } else if (!action.id || !Number.isInteger(action.quantity) || action.quantity < 1 || action.quantity > 9999999 ||
    typeof action.variant !== 'string' || action.variant.length > 80 || typeof action.sellUnit !== 'string' || action.sellUnit.length > 80) {
    throw new Error('Choose a valid product selection.');
  }
  if (registration && pathname === '/') return registration.act(action);
  cancelSiaAction();
  return new Promise((resolve, reject) => {
    queued = { action, resolve, reject };
    timeout = setTimeout(cancelSiaAction, 6000);
    navigate('/');
  });
}
