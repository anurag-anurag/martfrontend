import { registerPlugin } from '@capacitor/core';
import { getBackendOrigin, isCapacitorApp } from './runtime.js';

export const adminAndroidBuild = import.meta.env.MODE === 'android-admin';
export const isNativeAdmin = () => adminAndroidBuild && isCapacitorApp();
export const ADMIN_VERSION_CODE = 4;
const vault = adminAndroidBuild ? registerPlugin('AdminSessionVault') : null;
let token = '';
let initialization;

export async function adminToken() {
  if (!isNativeAdmin()) return '';
  initialization ??= vault.read().then(value => { token = value.token || ''; });
  await initialization;
  return token;
}

export async function storeAdminToken(next) {
  await adminToken();
  if (next) await vault.save({ token: next });
  else {
    token = '';
    await vault.clear();
  }
  token = next || '';
}

export async function adminHeaders() {
  const current = await adminToken();
  return { 'X-Store-Portal': 'staff', 'X-Store-Client': 'capacitor-admin-android',
    ...(current && { Authorization: `Bearer ${current}` }) };
}

export async function fetchStaffFile(path, { signal } = {}) {
  if (!isNativeAdmin()) return fetch(path, { credentials: 'same-origin', signal });
  const origin = getBackendOrigin();
  const url = new URL(path, origin);
  if (url.origin !== origin || !/^\/api\/(?:v1\/)?admin\//.test(url.pathname)) throw new Error('Invalid staff file.');
  return fetch(url, { credentials: 'omit', headers: await adminHeaders(), redirect: 'error', signal });
}
