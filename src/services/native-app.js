import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { Network } from '@capacitor/network';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isCapacitorApp } from './runtime.js';

let shellInitialized = false;
let lastBackPress = 0;

function readThemePalette() {
  const dark = document.documentElement?.dataset?.theme === 'dark';
  return {
    dark,
    color: dark ? '#111315' : '#F5F6F8',
  };
}

export async function syncNativeSystemBars() {
  if (!isCapacitorApp()) return;
  const { dark, color } = readThemePalette();
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color });
    await StatusBar.setStyle({ style: dark ? Style.Light : Style.Dark });
  } catch {
    // Some Android OEMs/versions ignore bar styling without failing startup.
  }
}

export async function triggerNativeHaptic(kind = 'selection') {
  if (!isCapacitorApp()) return false;
  try {
    if (kind === 'selection') {
      await Haptics.selectionStart();
      await Haptics.selectionChanged();
      await Haptics.selectionEnd();
      return true;
    }
    if (kind === 'success' || kind === 'warning' || kind === 'error') {
      await Haptics.notification({
        type: kind === 'success'
          ? NotificationType.Success
          : kind === 'warning'
            ? NotificationType.Warning
            : NotificationType.Error,
      });
      return true;
    }
    await Haptics.impact({
      style: kind === 'medium' || kind === 'impact' ? ImpactStyle.Medium : ImpactStyle.Light,
    });
    return true;
  } catch {
    return false;
  }
}

export async function openExternalUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    if (!['https:', 'http:'].includes(parsed.protocol)) return false;
    if (isCapacitorApp()) {
      await Browser.open({ url: parsed.href });
      return true;
    }
    window.open(parsed.href, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = typeof reader.result === 'string' ? reader.result : '';
      const comma = value.indexOf(',');
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error('Could not read PDF file.'));
    reader.readAsDataURL(blob);
  });
}

export async function saveAndSharePdfNative({ blob, fileName, share = false }) {
  if (!isCapacitorApp()) return false;
  const safeName = String(fileName || 'invoice.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const data = await blobToBase64(blob);
  const write = async (directory) => Filesystem.writeFile({
    path: safeName,
    data,
    directory,
    recursive: true,
  });
  let fileResult = null;
  if (!share) {
    try {
      fileResult = await write(Directory.Documents);
    } catch {
      fileResult = await write(Directory.Cache);
    }
  } else {
    fileResult = await write(Directory.Cache);
  }
  await Share.share({
    title: safeName,
    text: 'Surya General Store Invoice',
    url: fileResult.uri,
    files: [fileResult.uri],
    dialogTitle: share ? 'Share Invoice PDF' : 'Save or Open Invoice PDF',
  });
  return true;
}

export function initNativeShell({ onDismissTopLayer, onExitPrompt } = {}) {
  if (!isCapacitorApp() || shellInitialized) return () => {};
  shellInitialized = true;

  void syncNativeSystemBars();
  SplashScreen.hide().catch(() => {});

  const themeObserver = new MutationObserver(() => {
    void syncNativeSystemBars();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const handles = [];
  Promise.resolve(CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    window.dispatchEvent(new CustomEvent('smartmart-app-state', { detail: { active: Boolean(isActive) } }));
  })).then((h) => handles.push(h)).catch(() => {});

  Promise.resolve(CapacitorApp.addListener('backButton', ({ canGoBack }) => {
    if (onDismissTopLayer?.()) {
      lastBackPress = 0;
      return;
    }
    const openDialog = document.activeElement?.closest('dialog[open]') ||
      [...document.querySelectorAll('dialog[open]')].at(-1);
    if (openDialog) {
      lastBackPress = 0;
      openDialog.dispatchEvent(new CustomEvent('cancel', { cancelable: true, detail: { androidBack: true } }));
      return;
    }
    const url = new URL(window.location.href);
    const hasSubRoute = url.pathname !== '/' || Boolean(url.searchParams.get('view'));
    if (hasSubRoute || canGoBack) {
      lastBackPress = 0;
      window.history.back();
      return;
    }
    const now = Date.now();
    if (now - lastBackPress < 1900) {
      CapacitorApp.exitApp().catch(() => {});
      return;
    }
    lastBackPress = now;
    onExitPrompt?.();
  })).then((h) => handles.push(h)).catch(() => {});

  Promise.resolve(Network.addListener('networkStatusChange', (status) => {
    window.dispatchEvent(new CustomEvent('smartmart-network-change', { detail: { online: Boolean(status?.connected) } }));
  })).then((h) => handles.push(h)).catch(() => {});

  Promise.resolve(Keyboard.addListener('keyboardWillShow', () => {
    document.documentElement.setAttribute('data-app-keyboard', '');
  })).then((h) => handles.push(h)).catch(() => {});

  Promise.resolve(Keyboard.addListener('keyboardWillHide', () => {
    document.documentElement.removeAttribute('data-app-keyboard');
  })).then((h) => handles.push(h)).catch(() => {});

  return () => {
    shellInitialized = false;
    themeObserver.disconnect();
    for (const h of handles) h?.remove?.();
  };
}
