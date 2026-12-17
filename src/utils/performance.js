const QUALITY_KEY = 'smartmart-animation-quality';
export const ANIMATION_QUALITIES = ['ultra', 'high', 'balanced', 'low', 'disabled'];

let cachedWebGL;
export function canUseWebGL() {
  if (cachedWebGL !== undefined) return cachedWebGL;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGL = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { powerPreference: 'low-power' });
    cachedWebGL = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
}

export function clearWebGLProbeCache() {
  cachedWebGL = undefined;
}

export function detectDeviceCapabilities(ssrOnly = false) {
  if (ssrOnly || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      webgl: false,
      cores: 4,
      memory: 4,
      touch: false,
      finePointer: true,
      legacyChrome: false,
      lowEnd: false,
      reducedMotion: false,
      saveData: false,
    };
  }
  const ua = navigator.userAgent || '';
  const chromeMatch = ua.match(/Chrome\/(\d+)/i);
  const chromeVersion = chromeMatch ? Number(chromeMatch[1]) : 999;
  const legacyAndroid = /Android\s+[1-8](?:\.|$)/i.test(ua);
  const legacyChrome = (chromeVersion > 0 && chromeVersion <= 104) || legacyAndroid;
  const cores = Number(navigator.hardwareConcurrency) || 4;
  const memory = Number(navigator.deviceMemory) || 4;
  const touch = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches;
  const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? !touch;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const saveData = Boolean(navigator.connection?.saveData);
  const webgl = canUseWebGL();
  const lowEnd = !webgl || legacyChrome || saveData || cores <= 2 || memory <= 2;
  return { webgl, cores, memory, touch, finePointer, legacyChrome, lowEnd, reducedMotion, saveData };
}

export function readAnimationPreference() {
  try {
    const value = localStorage.getItem(QUALITY_KEY);
    const preference = ANIMATION_QUALITIES.includes(value) ? value : 'balanced';
    if (value === 'auto') localStorage.setItem(QUALITY_KEY, preference);
    return preference;
  } catch {
    return 'balanced';
  }
}

export function writeAnimationPreference(value) {
  const next = ANIMATION_QUALITIES.includes(value) ? value : 'balanced';
  try {
    localStorage.setItem(QUALITY_KEY, next);
  } catch { /* Local preference optional in restricted browsing */ }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('smartmart-animation-quality', { detail: next }));
  }
  return next;
}

export function resolveAnimationQuality(preference = 'balanced', storePolicy = {}, reducedOverride, ssrOnly = false) {
  const selected = preference === 'auto' || !ANIMATION_QUALITIES.includes(preference) ? 'balanced' : preference;
  const caps = detectDeviceCapabilities(ssrOnly);
  const reduced = Boolean(reducedOverride || caps.reducedMotion);
  const storeOff = storePolicy.animations === false || storePolicy.animationIntensity === 0;
  if (selected === 'disabled' || reduced || storeOff) {
    return {
      preference: selected,
      resolved: 'disabled',
      webgl: false,
      dpr: 1,
      particles: 0,
      hero3D: false,
      photo3D: false,
      gsap: false,
      magnetic: false,
      tilt3d: false,
      capabilities: caps,
      smoothScroll: false,
    };
  }

  let level = selected;
  if (caps.lowEnd) level = 'low';
  else if (level === 'ultra' && (caps.touch || caps.cores < 6 || caps.memory < 4)) level = 'high';

  const full = level === 'ultra' || level === 'high';
  const dprCap = level === 'ultra' ? 2 : level === 'high' ? 1.5 : level === 'balanced' ? 1.25 : 1;
  return {
    preference: selected,
    resolved: level,
    webgl: caps.webgl && level !== 'low',
    dpr: !ssrOnly && typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, dprCap) : 1,
    particles: level === 'ultra' ? 104 : level === 'high' ? 56 : level === 'balanced' ? 24 : 0,
    dprCap,
    shadows: full,
    hero3D: caps.webgl && level !== 'low',
    photo3D: caps.webgl && level !== 'low',
    gsap: full || level === 'balanced',
    magnetic: full && caps.finePointer && !caps.touch,
    tilt3d: caps.finePointer && !caps.touch && level !== 'low',
    smoothScroll: full && caps.finePointer && !caps.touch,
    capabilities: caps,
  };
}
