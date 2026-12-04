export const portalScope=()=>window.location.pathname.startsWith("/admin")?"staff":"customer";
export const sessionKey=(scope=portalScope())=>["session",scope];

export async function api(url, { method = "GET", body, signal, headers = {} } = {}) {
  const isFile = body instanceof FormData;
  const response = await fetch("/api/v1" + url, {
    method,
    signal,
    credentials: "same-origin",
    headers:{'X-Store-Portal':portalScope(),...(body!==undefined&&!isFile&&{'Content-Type':'application/json'}),...headers},
    body: isFile || body === undefined ? body : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The store service is unavailable. Try again shortly.");
  }
  if (!response.ok) {
    if (
      response.status === 401 &&
      (url.startsWith("/admin/") || url.startsWith("/customer/"))
    ) {
      window.dispatchEvent(new CustomEvent("smartmart-session-ended",{detail:url.startsWith("/admin/")?"staff":"customer"}));
    }
    const error = new Error(data.message || "This request failed.");
    error.status = response.status;
    throw error;
  }
  return data;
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
  return (
    product.images?.[0] ||
    "/media/" +
      (categories.find((category) => category._id === product.category)?.icon ||
        "daily") +
      ".svg"
  );
}
