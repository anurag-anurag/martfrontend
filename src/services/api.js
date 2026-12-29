import { apiUrl, clearNativeToken, isCapacitorApp, nativeRequestHeaders, resolveBackendUrl, setNativeBillDevice, setNativeToken } from './runtime.js';
import { adminHeaders, isNativeAdmin, storeAdminToken } from './admin-native.js';

export const portalScope=()=>{
  if (isNativeAdmin()) return "staff";
  if (isCapacitorApp()) return "customer";
  return window.location.pathname.startsWith("/admin")?"staff":"customer";
};
export const sessionKey=(scope=portalScope())=>["session",scope];

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

export async function api(url, { method = "GET", body, signal, headers = {}, timeoutMs = 24000 } = {}) {
  const isFile = body instanceof FormData;
  const upperMethod = String(method || "GET").toUpperCase();
  const canRetry = upperMethod === "GET" || upperMethod === "HEAD";
  const maxAttempts = canRetry ? 2 : 1;
  const scope = portalScope();

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), timeoutMs);
    const onAbort = () => controller.abort(signal.reason);
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const response = await fetch(apiUrl(url), {
        method: upperMethod,
        signal: controller.signal,
        credentials: isCapacitorApp() ? "omit" : "same-origin",
        headers: {
          'X-Store-Portal': scope,
          ...(isNativeAdmin() ? await adminHeaders() : nativeRequestHeaders(scope)),
          ...(body !== undefined && !isFile && { 'Content-Type': 'application/json' }),
          ...headers,
        },
        body: isFile || body === undefined ? body : JSON.stringify(body),
      });
      const refreshed = response.headers.get("X-Session-Token");
      if (refreshed && isCapacitorApp() && scope === "customer") {
        setNativeToken(refreshed);
      }
      if (response.status === 204) {
        if (url === "/auth/logout") {
          if (isNativeAdmin()) await storeAdminToken('');
          else clearNativeToken();
        }
        return null;
      }
      if (canRetry && attempt < maxAttempts && TRANSIENT_STATUSES.has(response.status)) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The store service is unavailable. Try again shortly.");
      }
      if (!response.ok) {
        if (isNativeAdmin() && response.status === 401 && url.startsWith('/admin/')) await storeAdminToken('');
        if (
          response.status === 401 &&
          (url.startsWith("/admin/") || url.startsWith("/customer/"))
        ) {
          if (url.startsWith("/customer/")) clearNativeToken();
          window.dispatchEvent(new CustomEvent("smartmart-session-ended",{detail:url.startsWith("/admin/")?"staff":"customer"}));
        }
        const error = new Error(data.message || "This request failed.");
        error.status = response.status;
        throw error;
      }
      if (isNativeAdmin() && url === '/auth/session' && !data) await storeAdminToken('');
      if (isNativeAdmin() && typeof data?.nativeToken === 'string') {
        const { nativeToken, ...profile } = data;
        await storeAdminToken(nativeToken);
        return profile;
      }
      if (data && typeof data === "object" && isCapacitorApp() && scope === "customer") {
        if (data.nativeToken) setNativeToken(data.nativeToken);
        if (data.billDeviceToken) setNativeBillDevice(data.billDeviceToken);
        if ("nativeToken" in data || "billDeviceToken" in data) {
          const clean = { ...data };
          delete clean.nativeToken;
          delete clean.billDeviceToken;
          return clean;
        }
      }
      return data;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error?.name === "TimeoutError"
        ? new Error("The store server is taking longer to respond. Try again shortly.")
        : error;
      if (!canRetry || attempt >= maxAttempts) throw lastError;
      await new Promise((r) => setTimeout(r, 700));
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
  throw lastError || new Error("The store service is unavailable.");
}
export const send = (url, body = {}, method = "POST") =>
  api(url, { method, body });
export function parameters(values) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== "" && value !== undefined && value !== null)
      params.set(key, value);
  return params.toString();
}
export const price = (value = 0, currency = "INR", locale = "en") =>
  new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: value % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value / 100);
export const paise = (value) => Math.round(Number(value) * 100);
export const milli = (value) => Math.round(Number(value) * 1000);
export const moneyNumber = (value) => value / 100;
export const qty = (value) => value / 1000;
export const line = (price, quantity, discount = 0, tax = 0) => {
  const round = (amount, part, total) =>
    Number(
      (BigInt(amount) * BigInt(part) + BigInt(total) / 2n) / BigInt(total),
    );
  const gross = round(price, quantity, 1000);
  const saving = round(gross, discount, 10000);
  const net = gross - saving;
  const gst = round(net, tax, 10000);
  return { gross, saving, net, gst, total: net + gst };
};
export const uuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
};
export function imageFor(product, categories = []) {
  return resolveBackendUrl(
    product.images?.[0] ||
    "/media/" +
      (categories.find((category) => category._id === product.category)?.icon ||
        "daily") +
      ".svg",
  );
}
