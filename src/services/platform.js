/**
 * Cross-platform capability, haptic, lifecycle, network, and safe-area helpers.
 * Uses pure browser APIs on the web and automatically delegates to native
 * Capacitor plugins if/when the app is packaged inside a Capacitor shell.
 *
 * Future Capacitor integration notes (not bundled today, budget ₹0):
 * 1. Configure `server.url` or absolute `VITE_API_BASE` pointing to the
 *    production HTTPS API instead of relying on Cloudflare Pages `_worker.js`
 *    same-origin `/api` proxying inside `capacitor://localhost` / `http://localhost`.
 * 2. Update backend CORS `origin` allowlist and SameSite=None / Secure cookie or
 *    Bearer token rules if running from a native WebView scheme.
 * 3. Install optional `@capacitor/haptics`, `@capacitor/app`, `@capacitor/keyboard`,
 *    `@capacitor/network`, `@capacitor/share`, `@capacitor/status-bar`,
 *    `@capacitor/splash-screen`, and `@capacitor/filesystem` when building native
 *    binaries; this module checks `window.Capacitor.Plugins` before calling them.
 * 4. Add AndroidManifest / Info.plist permissions only for used capabilities
 *    (camera/microphone for SIA voice & scanner, storage/share for PDF invoices)
 *    and configure App Links / Universal Links for `/`, `/login`, `/register`.
 */

const HAPTIC_PATTERNS = {
  selection: 8,
  light: 12,
  medium: 18,
  impact: 22,
  success: [10, 28, 14],
  warning: [16, 40, 16],
  error: [22, 42, 22],
};

let lastHapticAt = 0;

export function isCapacitorNative() {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function getCapacitorPlugins() {
  if (!isCapacitorNative()) return null;
  return window.Capacitor?.Plugins || null;
}

export function isInstalledWebApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true,
  );
}

export function isStandaloneDisplay() {
  if (typeof window === 'undefined') return false;
  return isInstalledWebApp() || Boolean(window.matchMedia?.('(display-mode: fullscreen)')?.matches);
}

export function getPlatformInfo() {
  if (typeof window === 'undefined') {
    return {
      isNative: false,
      isStandalone: false,
      coarsePointer: false,
      hasTouch: false,
      reducedMotion: false,
      canVibrate: false,
      supportsVisualViewport: false,
      supportsShare: false,
      supportsViewTransitions: false,
    };
  }
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  return {
    isNative: isCapacitorNative(),
    isStandalone: isStandaloneDisplay(),
    coarsePointer,
    hasTouch: (navigator.maxTouchPoints || 0) > 0 || coarsePointer,
    reducedMotion,
    canVibrate: typeof navigator.vibrate === 'function',
    supportsVisualViewport: Boolean(window.visualViewport),
    supportsShare: typeof navigator.share === 'function',
    supportsViewTransitions: typeof document.startViewTransition === 'function',
  };
}

/**
 * Trigger light, respectful haptic feedback on compatible devices.
 * Note: Web Vibration API works primarily on Android Chromium browsers;
 * iOS Safari does not expose `navigator.vibrate` and silently falls back to
 * visual feedback without throwing.
 */
export function triggerHaptic(kind = 'selection', { enabled = true } = {}) {
  if (!enabled || typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return false;
  const now = Date.now();
  if (now - lastHapticAt < 45) return false;
  lastHapticAt = now;

  const plugins = getCapacitorPlugins();
  if (plugins?.Haptics) {
    try {
      if (kind === 'selection' && plugins.Haptics.selectionStart) {
        plugins.Haptics.selectionStart();
        plugins.Haptics.selectionChanged?.();
        plugins.Haptics.selectionEnd?.();
        return true;
      }
      if ((kind === 'success' || kind === 'warning' || kind === 'error') && plugins.Haptics.notification) {
        plugins.Haptics.notification({ type: kind.toUpperCase() });
        return true;
      }
      if (plugins.Haptics.impact) {
        plugins.Haptics.impact({ style: kind === 'medium' || kind === 'impact' ? 'MEDIUM' : 'LIGHT' });
        return true;
      }
    } catch {
      // Ignore native bridge rejections in webviews
    }
  }

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  const userActivation = navigator.userActivation;
  if (userActivation && !userActivation.hasBeenActive && !userActivation.isActive) return false;
  try {
    return Boolean(navigator.vibrate(HAPTIC_PATTERNS[kind] ?? HAPTIC_PATTERNS.selection));
  } catch {
    return false;
  }
}

export async function shareContent({ title, text, url, files } = {}) {
  const plugins = getCapacitorPlugins();
  if (plugins?.Share?.share) {
    try {
      return await plugins.Share.share({ title, text, url });
    } catch {
      return null;
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const payload = { title, text, url };
    if (files?.length && navigator.canShare?.({ files })) payload.files = files;
    try {
      await navigator.share(payload);
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && (url || text)) {
    try {
      await navigator.clipboard.writeText(url || text);
      return 'copied';
    } catch {
      return false;
    }
  }
  return false;
}

export function subscribeNetworkStatus(onChange) {
  if (typeof window === 'undefined') return () => {};
  const handleOnline = () => onChange(true);
  const handleOffline = () => onChange(false);
  const handleNative = (event) => onChange(Boolean(event.detail?.online));
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('smartmart-network-change', handleNative);

  const plugins = getCapacitorPlugins();
  let nativeHandle = null;
  if (plugins?.Network?.addListener) {
    Promise.resolve(plugins.Network.addListener('networkStatusChange', (status) => onChange(Boolean(status?.connected))))
      .then((handle) => { nativeHandle = handle; })
      .catch(() => {});
  }

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('smartmart-network-change', handleNative);
    nativeHandle?.remove?.();
  };
}

export function subscribeAppLifecycle(onChange) {
  if (typeof document === 'undefined') return () => {};
  const handleVisibility = () => onChange({ active: document.visibilityState === 'visible' });
  const handleAppState = (event) => onChange({ active: Boolean(event.detail?.active) });
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('smartmart-app-state', handleAppState);

  const plugins = getCapacitorPlugins();
  let nativeHandle = null;
  if (plugins?.App?.addListener) {
    Promise.resolve(plugins.App.addListener('appStateChange', (state) => onChange({ active: Boolean(state?.isActive) })))
      .then((handle) => { nativeHandle = handle; })
      .catch(() => {});
  }

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('smartmart-app-state', handleAppState);
    nativeHandle?.remove?.();
  };
}

export function registerNativeBackHandler(handler) {
  const plugins = getCapacitorPlugins();
  if (!plugins?.App?.addListener) return () => {};
  let nativeHandle = null;
  Promise.resolve(plugins.App.addListener('backButton', (info) => handler(info)))
    .then((handle) => { nativeHandle = handle; })
    .catch(() => {});
  return () => nativeHandle?.remove?.();
}

export function getSafeAreaInsets() {
  if (typeof document === 'undefined' || !document.documentElement) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const style = getComputedStyle(document.documentElement);
  const parse = (prop) => parseFloat(style.getPropertyValue(prop)) || 0;
  return {
    top: parse('--safe-top'),
    right: parse('--safe-right'),
    bottom: parse('--safe-bottom'),
    left: parse('--safe-left'),
  };
}
