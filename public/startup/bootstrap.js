(() => {
  const cacheKey = 'smartmart-public-branding';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const themes = ['system', 'light', 'dark'];
  const { defaultStoreName, defaultStoreLogo, defaultStoreTagline, nativeApiOrigin } = document.documentElement.dataset;
  const isNativeApp = () => Boolean(window.Capacitor?.isNativePlatform?.());
  const nativeOrigin = () => (nativeApiOrigin || 'https://martbackend-bg2z.onrender.com').replace(/\/+$/, '');
  const resolveAsset = value => (isNativeApp() && typeof value === 'string' && value.startsWith('/uploads/') ? nativeOrigin() + value : value);
  const image = value => typeof value === 'string' && /^\/(media|uploads)\/[a-z0-9._-]+$/i.test(value) ? value : '';
  const hex = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value : '';
  const label = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const legacyName = /^smart[\s-]*mart[\s-]*3600?$/i;
  const storeName = value => {
    const name = label(value, 100);
    return !name || legacyName.test(name) ? defaultStoreName : name;
  };

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function cache(value) {
    try {
      const serialized = JSON.stringify(value);
      if (read(cacheKey) !== serialized) localStorage.setItem(cacheKey, serialized);
    } catch { /* Startup still works when local storage is unavailable. */ }
  }

  function branding(settings = {}) {
    const values = settings.branding || settings;
    const name = values.storeName || settings.name;
    const legacy = legacyName.test(label(name, 100));
    const tagline = label(values.tagline, 120);
    const taglineConfigured = values.taglineConfigured ?? Boolean(tagline);
    const brandImage = value => value==='/media/surya-store-badge.png'||value==='/startup/store.svg' ? defaultStoreLogo : image(value);
    const logo = brandImage(values.storeLogo ?? settings.logo) || defaultStoreLogo;
    return {
      storeName: storeName(name),
      storeLogo: logo,
      tagline: taglineConfigured ? tagline : defaultStoreTagline,
      taglineConfigured,
      favicon: brandImage(values.favicon) || logo,
      brandColor: legacy ? '' : hex(values.brandColor),
      accentColor: legacy ? '' : hex(values.accentColor),
      theme: themes.includes(settings.theme) ? settings.theme : 'system',
      animations: settings.experience?.animations ?? settings.animations ?? true,
    };
  }

  function normalizeSettings(settings) {
    const name = storeName(settings.name);
    if (!settings.branding) return { ...settings, name };
    const { storeName: nameOnSplash, brandColor, accentColor } = branding(settings);
    return { ...settings, name, branding: { ...settings.branding, storeName: nameOnSplash, brandColor, accentColor } };
  }

  function readCache() {
    try { return branding(JSON.parse(read(cacheKey)) || {}); } catch { return branding(); }
  }

  let brand = readCache();
  let splash, template, firstRequest, phaseTimer, bundleTimer, catalogueTimer, retryTimer, wakeTimer, settingsController;
  let retryDelay = 5000;
  let catalogueReady = false;
  const wakeSessionKey = 'surya-server-wake-shown';
  let wakeShownBefore = false;
  try { wakeShownBefore = sessionStorage.getItem(wakeSessionKey) === '1'; } catch { wakeShownBefore = false; }
  let wakeShowingNow = false;
  let wakeRemaining = 90;
  const formatCountdown = seconds => {
    if (seconds <= 0) return 'almost ready';
    const mins = Math.floor(seconds / 60);
    const secs = String(seconds % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };
  const syncWakeCountdown = () => {
    const node = splash?.querySelector('[data-startup-countdown]');
    if (node) node.textContent = formatCountdown(wakeRemaining);
  };
  const earlyFocus = event => {
    if (!dismissed && splash && event.target.closest?.('#root')) splash.querySelector('[data-startup-status]').focus();
  };
  let routeReady = false;
  let routeErrored = false;
  let connection = 'connecting';
  let dismissed = false;

  function showWakeNotice() {
    if (wakeShownBefore || wakeShowingNow || dismissed) return;
    wakeShowingNow = true;
    wakeShownBefore = true;
    wakeRemaining = 90;
    try { sessionStorage.setItem(wakeSessionKey, '1'); } catch { /* Storage optional. */ }
    const wake = splash?.querySelector('[data-startup-wake]');
    if (wake) wake.hidden = false;
    syncWakeCountdown();
    clearInterval(wakeTimer);
    wakeTimer = setInterval(() => {
      if (dismissed || connection === 'ready') { clearInterval(wakeTimer); return; }
      wakeRemaining = Math.max(0, wakeRemaining - 1);
      syncWakeCountdown();
      if (wakeRemaining <= 0) clearInterval(wakeTimer);
    }, 1000);
  }

  function paint(element, identity) {
    if (!element) return;
    element.querySelector('[data-store-name]').textContent = identity.storeName || defaultStoreName;
    const tagline = element.querySelector('[data-store-tagline]');
    tagline.textContent = identity.tagline;
    tagline.hidden = !identity.tagline;
    const logo = element.querySelector('.startup-logo > img');
    const fallback = element.querySelector('.startup-logo-fallback');
    const src=identity.storeLogo===defaultStoreLogo?null:resolveAsset(identity.storeLogo);
    if (logo.getAttribute('src') !== src) {
      logo.hidden = true;
      fallback.style.display = '';
      logo.onload = () => { logo.hidden = false; fallback.style.display = 'none'; };
      logo.onerror = () => { logo.hidden = true; fallback.style.display = ''; };
      if (src) logo.src = src;
      else logo.removeAttribute('src');
    }
    element.style.setProperty('--start-brand', identity.brandColor || '');
    element.style.setProperty('--start-highlight', identity.accentColor || '');
    const customer = document.documentElement.dataset.portal === 'customer' && !element.dataset.previewTheme;
    const preference = customer ? read('smartmart-animation-quality') : null;
    element.toggleAttribute('data-motion-off', !identity.animations || preference === 'disabled');
    element.toggleAttribute('data-motion-low', !!customer && (preference === 'low' || /Android [1-8](?:\.|\s|;)/i.test(navigator.userAgent)));
  }

  function publish(settings, persist = true) {
    brand = branding(settings);
    if (persist) cache(brand);
    window.smartmartTheme?.apply(brand.theme);
    if (!location.pathname.startsWith('/products/')) {
      const name = brand.storeName || defaultStoreName;
      document.title = location.pathname === '/' && !isNativeApp()
        ? name + ' | Groceries & Daily Essentials'
        : name;
    }
    const icon = document.querySelector('link[rel="icon"]');
    const iconPath = brand.favicon || defaultStoreLogo;
    if (icon?.getAttribute('href') !== iconPath) icon?.setAttribute('href', iconPath);
    icon?.removeAttribute('type');
    paint(splash, brand);
  }

  function storeReady(settings) {
    if (routeErrored) return;
    clearTimeout(phaseTimer);
    clearTimeout(retryTimer);
    clearInterval(wakeTimer);
    connection = 'ready';
    publish(settings);
    advance();
  }

  function advance() {
    if (connection !== 'ready') return;
    if (!routeReady) status('opening', 'Preparing the storefront…');
    else if (location.pathname === '/' && !catalogueReady) {
      status('catalogue', 'Loading the catalogue…');
      if (!catalogueTimer) catalogueTimer = setTimeout(leave, 5500);
    } else leave();
  }

  function status(value, text) {
    if (!splash || dismissed || (routeErrored && value !== 'reload')) return;
    splash.dataset.phase = value;
    const statusLine = splash.querySelector('[data-startup-status]');
    statusLine.textContent = text;
    const recovery = value === 'offline' || value === 'reload';
    splash.querySelector('.startup-track').hidden = value === 'reload';
    const actions = splash.querySelector('.startup-actions');
    if (!recovery && actions.contains(document.activeElement)) statusLine.focus({ preventScroll: true });
    actions.hidden = !recovery;
    splash.querySelector('[data-startup-retry]').hidden = value === 'reload';
    splash.querySelector('[data-startup-reload]').hidden = value !== 'reload';
  }

  function leave() {
    if (dismissed || !splash) return;
    dismissed = true;
    clearTimeout(bundleTimer);
    clearTimeout(phaseTimer);
    clearTimeout(catalogueTimer);
    clearTimeout(retryTimer);
    clearInterval(wakeTimer);
    document.removeEventListener('focusin', earlyFocus);
    const root = document.getElementById('root');
    if (root) root.inert = false;
    if (splash.contains(document.activeElement)) {
      const target = root?.querySelector('main') || root;
      if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target?.focus({ preventScroll: true });
      if (splash.contains(document.activeElement)) document.activeElement.blur();
    }
    window.dispatchEvent(new Event('smartmart-startup-ready'));
    window.Capacitor?.Plugins?.SplashScreen?.hide?.().catch?.(() => {});
    splash.inert = true;
    splash.setAttribute('aria-hidden', 'true');
    splash.dataset.phase = 'leaving';
    const remove = () => splash.remove();
    if (reducedMotion.matches || splash.hasAttribute('data-motion-off')) remove();
    else {
      splash.addEventListener('transitionend', event => { if (event.target === splash) remove(); });
      setTimeout(remove, 350);
    }
  }

  async function fetchSettings(controller) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const timeout = new AbortController();
      const abort = () => timeout.abort();
      const timer = setTimeout(abort, 28000);
      controller.signal.addEventListener('abort', abort, { once: true });
      if (controller.signal.aborted) abort();
      try {
        if (navigator.onLine === false) throw new Error('You appear to be offline.');
        const endpoint = (isNativeApp() ? nativeOrigin() : '') + '/api/v1/settings';
        const response = await fetch(endpoint, {
          cache: 'no-store',
          signal: timeout.signal,
          credentials: isNativeApp() ? 'omit' : 'same-origin',
          headers: isNativeApp() ? { 'X-Store-Client': 'capacitor-android', 'X-Store-Portal': 'customer' } : undefined,
        });
        if (!response.ok) throw Object.assign(new Error('The store service is unavailable.'), { status: response.status });
        const data = await response.json();
        if (!data || typeof data.name !== 'string') throw new Error('The store response is unavailable.');
        return data;
      } catch (error) {
        if (controller.signal.aborted || attempt || navigator.onLine === false || (error.status && error.status < 500)) throw error;
        showWakeNotice();
        status('connecting', wakeShowingNow ? 'Starting server…' : 'Waiting for the store server…');
        await new Promise(resolve => setTimeout(resolve, 800));
      } finally {
        clearTimeout(timer);
        controller.signal.removeEventListener('abort', abort);
      }
    }
  }

  function requestSettings() {
    clearTimeout(retryTimer);
    connection = 'connecting';
    status('connecting', 'Connecting to the store…');
    clearTimeout(phaseTimer);
    phaseTimer = setTimeout(() => {
      showWakeNotice();
      status('connecting', wakeShowingNow ? 'Starting server…' : 'Waiting for the store server…');
    }, 3800);
    settingsController?.abort();
    const controller = new AbortController();
    settingsController = controller;
    const request = fetchSettings(controller);
    firstRequest = request;
    request.then(settings => {
      if (settingsController === controller) storeReady(settings);
    }, () => {
      if (settingsController !== controller) return;
      clearTimeout(phaseTimer);
      connection = 'offline';
      showWakeNotice();
      status('offline', wakeShowingNow ? 'Waiting for server…' : 'Waiting for the store…');
      if (!dismissed && !routeErrored) {
        retryTimer = setTimeout(retry, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 20000);
      }
    });
  }

  function retry() {
    if (dismissed || routeErrored || connection !== 'offline') return;
    requestSettings();
    window.dispatchEvent(new Event('smartmart-startup-retry'));
  }

  function mount() {
    const target = document.getElementById('startup-splash');
    const root = document.getElementById('root');
    if (!target?.querySelector('.startup-actions') || !root) return;
    observer.disconnect();
    splash = target;
    template = splash.cloneNode(true);
    if (document.documentElement.dataset.portal === 'staff') {
      dismissed = true;
      target.remove();
      splash = null;
      return;
    }
    splash.dataset.active = '';
    root.inert = true;
    if (!('inert' in HTMLElement.prototype)) document.addEventListener('focusin', earlyFocus);
    paint(splash, brand);
    const wake = splash.querySelector('[data-startup-wake]');
    if (wake && wakeShowingNow) {
      wake.hidden = false;
      syncWakeCountdown();
    }
    splash.querySelector('[data-startup-retry]').addEventListener('click', retry);
    if (connection === 'offline') status('offline', 'Waiting for the store…');
    else status(connection === 'ready' ? 'opening' : 'connecting', connection === 'ready' ? 'Opening the store…' : 'Connecting to the store…');
    bundleTimer = setTimeout(() => {
      if (!routeReady) status('reload', 'The application could not open. Reload the page to try again.');
    }, 62000);
  }

  const observer = new MutationObserver(mount);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  publish(brand, false);
  requestSettings();
  window.addEventListener('storage', event => {
    if (event.key === cacheKey) publish(readCache(), false);
  });
  window.addEventListener('online', retry);
  window.addEventListener('error', event => {
    if (!routeReady && event.target?.tagName === 'SCRIPT') window.smartmartStartup?.routeFailed();
  }, true);
  window.smartmartStartup = {
    takeSettings() { const request = firstRequest; firstRequest = undefined; return request; },
    isDismissed() { return dismissed; },
    publish,
    normalizeSettings,
    storeReady,
    routeReady() {
      routeReady = true;
      if (connection === 'ready') advance();
      else if (connection === 'offline') status('offline', 'Waiting for the store…');
    },
    catalogueReady() {
      catalogueReady = true;
      advance();
    },
    routeFailed() {
      routeErrored = true;
      clearTimeout(bundleTimer);
      clearTimeout(phaseTimer);
      clearTimeout(catalogueTimer);
      clearTimeout(retryTimer);
      clearInterval(wakeTimer);
      status('reload', 'The application could not open. Reload the page to try again.');
    },
    motionTarget() {
      return !dismissed && brand.animations && !splash?.hasAttribute('data-motion-off') && document.documentElement.dataset.portal === 'customer'
        ? splash?.querySelector('.startup-orbits') : null;
    },
    preview(settings, theme) {
      if (!template) return null;
      const element = template.cloneNode(true);
      element.removeAttribute('id');
      element.dataset.active = '';
      element.dataset.previewTheme = theme;
      paint(element, branding(settings));
      element.querySelector('[data-startup-status]').textContent = 'Opening the store…';
      return element;
    },
  };
})();
