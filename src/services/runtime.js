import { Capacitor } from '@capacitor/core';

export const APP_ID = 'com.anuragcodes.suryastore';
export const APP_NAME = 'Surya General Store';
export const APP_VERSION = '1.0.0';
export const APP_VERSION_CODE = 1;

export const DEFAULT_BACKEND_ORIGIN = 'https://martbackend-bg2z.onrender.com';
export const DEFAULT_STORE_ORIGIN = 'https://surya-store.pages.dev';

const NATIVE_TOKEN_KEY = 'sgs-native-customer-session-v1';
const NATIVE_BILL_DEVICE_KEY = 'sgs-native-bill-device-v1';
const PUBLIC_CACHE_PREFIX = 'sgs-public-cache-v1:';
const APP_ORIGIN_ATTR = 'nativeApiOrigin';

export function isCapacitorApp() {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(Capacitor?.isNativePlatform?.() || window.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function getStoreWebOrigin() {
  const configured = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_STORE_URL : '';
  const candidate = String(configured || DEFAULT_STORE_ORIGIN).trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') return parsed.origin;
  } catch { /* fallback */ }
  return DEFAULT_STORE_ORIGIN;
}

export function getBackendOrigin() {
  if (!isCapacitorApp()) return '';
  const envOrigin = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_NATIVE_API_ORIGIN : '';
  const domOrigin = typeof document !== 'undefined' ? document.documentElement?.dataset?.[APP_ORIGIN_ATTR] : '';
  const candidate = String(envOrigin || domOrigin || DEFAULT_BACKEND_ORIGIN).trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || (import.meta.env?.DEV && parsed.protocol === 'http:')) {
      return parsed.origin;
    }
  } catch { /* fallback */ }
  return DEFAULT_BACKEND_ORIGIN;
}

export function resolveBackendUrl(path = '') {
  if (!path || typeof path !== 'string') return path;
  if (!isCapacitorApp()) return path;
  const origin = getBackendOrigin();
  if (!origin) return path;
  if (/^\/(?:api|uploads|socket\.io)(?:\/|\?|$)/.test(path)) {
    return origin + path;
  }
  return path;
}

export function apiUrl(path = '') {
  return resolveBackendUrl('/api/v1' + path);
}

export function getNativeToken() {
  if (!isCapacitorApp() || typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(NATIVE_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setNativeToken(token) {
  if (!isCapacitorApp() || typeof localStorage === 'undefined') return;
  try {
    if (token) localStorage.setItem(NATIVE_TOKEN_KEY, String(token));
    else localStorage.removeItem(NATIVE_TOKEN_KEY);
  } catch { /* Storage optional */ }
}

export function clearNativeToken() {
  setNativeToken('');
  setNativeBillDevice('');
}

export function getNativeBillDevice() {
  if (!isCapacitorApp() || typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(NATIVE_BILL_DEVICE_KEY) || '';
  } catch {
    return '';
  }
}

export function setNativeBillDevice(token) {
  if (!isCapacitorApp() || typeof localStorage === 'undefined') return;
  try {
    if (token && /^[\w-]{43}$/.test(token)) localStorage.setItem(NATIVE_BILL_DEVICE_KEY, token);
    else if (!token) localStorage.removeItem(NATIVE_BILL_DEVICE_KEY);
  } catch { /* Storage optional */ }
}

export function nativeRequestHeaders(scope = 'customer') {
  if (!isCapacitorApp()) return {};
  const headers = { 'X-Store-Client': 'capacitor-android' };
  if (scope === 'customer') {
    const token = getNativeToken();
    const billDevice = getNativeBillDevice();
    if (token) headers.Authorization = 'Bearer ' + token;
    if (billDevice) headers['X-Bill-Device'] = billDevice;
  }
  return headers;
}

export function readPublicCache(key, maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  if (typeof localStorage === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number' || Date.now() - parsed.savedAt > maxAgeMs) {
      return undefined;
    }
    return parsed.data;
  } catch {
    return undefined;
  }
}

export function writePublicCache(key, data) {
  if (typeof localStorage === 'undefined' || data === undefined) return;
  try {
    localStorage.setItem(PUBLIC_CACHE_PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch { /* Quota full - ignore cleanly */ }
}
