const CACHE = new Map();
const MAX_CACHE = 48;

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hueToRgb(p, q, t) {
  let n = t;
  if (n < 0) n += 1;
  if (n > 1) n -= 1;
  if (n < 1 / 6) return p + (q - p) * 6 * n;
  if (n < 1 / 2) return q;
  if (n < 2 / 3) return p + (q - p) * (2 / 3 - n) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function detectBackdrop(data, w, h) {
  const total = w * h;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isStudioWhite = (idx) => {
    const o = idx * 4;
    if (data[o + 3] < 24) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    return hi > 234 && lo > 218 && hi - lo < 22;
  };

  const push = (idx) => {
    if (bg[idx] || !isStudioWhite(idx)) return;
    bg[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    push(y * w);
    push(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(idx - 1);
    if (x + 1 < w) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y + 1 < h) push(idx + w);
  }
  return bg;
}

export function renderShadeProductImage(src, hexColor) {
  if (!src || !hexColor || /\.svg(?:$|\?)/i.test(src)) return Promise.resolve('');
  const rgb = hexToRgb(hexColor);
  if (!rgb) return Promise.resolve('');
  const key = src + '|' + hexColor.toLowerCase();
  if (CACHE.has(key)) return CACHE.get(key);

  const task = new Promise((resolve) => {
    const loadImage = (imageSrc, allowAnonFallback = true, revokeAfterLoad = false) => {
      const img = new Image();
      if (allowAnonFallback && !imageSrc.startsWith('blob:') && !imageSrc.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.decoding = 'async';
      img.onload = () => {
        try {
          const nw = img.naturalWidth || 0;
          const nh = img.naturalHeight || 0;
          if (!nw || !nh) return resolve('');
          const scale = Math.min(1, 1400 / Math.max(nw, nh));
          const w = Math.max(1, Math.round(nw * scale));
          const h = Math.max(1, Math.round(nh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return resolve('');
          ctx.drawImage(img, 0, 0, w, h);

          const imgData = ctx.getImageData(0, 0, w, h);
          const data = imgData.data;
          const bg = detectBackdrop(data, w, h);
          const [tH, tS, tL] = rgbToHsl(rgb[0], rgb[1], rgb[2]);

          for (let idx = 0; idx < bg.length; idx++) {
            if (bg[idx]) continue;
            const o = idx * 4;
            const a = data[o + 3];
            if (a < 20) continue;
            const r = data[o];
            const g = data[o + 1];
            const b = data[o + 2];
            const [, pS, pL] = rgbToHsl(r, g, b);

            if (pL < 0.11 || (pL > 0.95 && pS < 0.06)) continue;

            const satFactor = pS > 0.1 ? 0.98 : 0.78;
            const highlightFade = pL > 0.86 ? clamp01((0.97 - pL) / 0.11) : 1;
            const shadowFade = pL < 0.18 ? clamp01((pL - 0.11) / 0.07) : 1;
            const blend = (pS > 0.12 ? 0.94 : 0.84) * highlightFade * shadowFade;
            if (blend <= 0.02) continue;

            const outS = clamp01(tS * satFactor * (pS > 0.1 ? 0.94 + Math.min(0.14, pS * 0.25) : 0.88));
            const toneShift = (tL - 0.5) * 0.34;
            const lMix = pS > 0.12 ? 0.34 : 0.24;
            const outL = clamp01(pL * (1 + toneShift * 0.45) + (tL - pL) * lMix);
            const [nR, nG, nB] = hslToRgb(tH, outS, outL);

            data[o] = Math.round(r * (1 - blend) + nR * blend);
            data[o + 1] = Math.round(g * (1 - blend) + nG * blend);
            data[o + 2] = Math.round(b * (1 - blend) + nB * blend);
          }

          ctx.putImageData(imgData, 0, 0);
          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve('');
              resolve(URL.createObjectURL(blob));
            },
            'image/webp',
            0.96,
          );
        } catch {
          resolve('');
        } finally {
          if (revokeAfterLoad) URL.revokeObjectURL(imageSrc);
        }
      };
      img.onerror = () => {
        if (revokeAfterLoad) URL.revokeObjectURL(imageSrc);
        resolve('');
      };
      img.src = imageSrc;
    };

    if (typeof fetch === 'function' && !src.startsWith('blob:') && !src.startsWith('data:')) {
      fetch(src, { credentials: typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() ? 'omit' : 'same-origin' })
        .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('fetch failed'))))
        .then((blob) => {
          const objectUrl = URL.createObjectURL(blob);
          loadImage(objectUrl, false, true);
        })
        .catch(() => loadImage(src, true, false));
    } else {
      loadImage(src, true, false);
    }
  });

  if (CACHE.size >= MAX_CACHE) {
    const firstKey = CACHE.keys().next().value;
    CACHE.delete(firstKey);
  }
  CACHE.set(key, task);
  return task;
}
