(() => {
  const cacheKey = 'smartmart-public-branding';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const themes = ['system', 'light', 'dark'];
  const { defaultStoreName, defaultStoreLogo } = document.documentElement.dataset;
  const image = value => typeof value === 'string' && /^\/(media|uploads)\/[a-z0-9._-]+$/i.test(value) ? value : '';
  const hex = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value : '';
  const label = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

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
    const name = label(values.storeName ?? settings.name, 100);
    const brandImage = value => value==='/media/surya-store-badge.png'||value==='/startup/store.svg' ? defaultStoreLogo : image(value);
    const logo = brandImage(values.storeLogo ?? settings.logo) || defaultStoreLogo;
    return {
      storeName: name,
      storeLogo: logo,
      tagline: values.taglineConfigured === false ? '' : label(values.tagline, 120),
      favicon: brandImage(values.favicon) || logo,
      brandColor: hex(values.brandColor),
      accentColor: hex(values.accentColor),
      theme: themes.includes(settings.theme) ? settings.theme : 'system',
      animations: settings.experience?.animations ?? settings.animations ?? true,
    };
  }

  function readCache() {
    try { return branding(JSON.parse(read(cacheKey)) || {}); } catch { return branding(); }
  }

  let brand = readCache();
  let splash, template, firstRequest, phaseTimer, bundleTimer, releaseTimer;
  let routeReady = false;
  let routeErrored = false;
  let connection = 'connecting';
  let dismissed = false;

  function paint(element, identity) {
    if (!element) return;
    element.querySelector('[data-store-name]').textContent = identity.storeName || defaultStoreName;
    const tagline = element.querySelector('[data-store-tagline]');
    tagline.textContent = identity.tagline;
    tagline.hidden = !identity.tagline;
    const logo = element.querySelector('.startup-logo > img');
    const fallback = element.querySelector('.startup-logo-fallback');
    const src=identity.storeLogo===defaultStoreLogo?null:identity.storeLogo;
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
    element.toggleAttribute('data-motion-off', !identity.animations);
  }

  function publish(settings, persist = true) {
    brand = branding(settings);
    if (persist) cache(brand);
    window.smartmartTheme?.apply(brand.theme);
    document.title = brand.storeName || defaultStoreName;
    const icon = document.querySelector('link[rel="icon"]');
    const iconPath = brand.favicon || defaultStoreLogo;
    if (icon?.getAttribute('href') !== iconPath) icon?.setAttribute('href', iconPath);
    icon?.removeAttribute('type');
    paint(splash, brand);
  }

  function status(value, text) {
    if (!splash || dismissed || (routeErrored && value !== 'reload')) return;
    splash.dataset.phase = value;
    splash.querySelector('[data-startup-status]').textContent = text;
    const recovery = value === 'offline' || value === 'reload';
    splash.querySelector('.startup-track').hidden = recovery;
    splash.querySelector('.startup-actions').hidden = !recovery;
    splash.querySelector('[data-startup-retry]').hidden = value === 'reload';
    splash.querySelector('[data-startup-continue]').hidden = !routeReady;
  }

  function leave() {
    if (dismissed || !splash) return;
    dismissed = true;
    clearTimeout(bundleTimer);
    clearTimeout(phaseTimer);
    clearTimeout(releaseTimer);
    document.getElementById('root').inert = false;
    window.dispatchEvent(new Event('smartmart-startup-ready'));
    splash.inert = true;
    splash.setAttribute('aria-hidden', 'true');
    splash.dataset.phase = 'leaving';
    const remove = () => splash.remove();
    if (reducedMotion.matches || !brand.animations) remove();
    else {
      splash.addEventListener('transitionend', event => { if (event.target === splash) remove(); });
      setTimeout(remove, 350);
    }
  }

  async function fetchSettings() {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 28000);
      try {
        const response = await fetch('/api/v1/settings', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw Object.assign(new Error('The store service is unavailable.'), { status: response.status });
        const data = await response.json();
        if (!data || typeof data.name !== 'string') throw new Error('The store response is unavailable.');
        return data;
      } catch (error) {
        if (attempt || navigator.onLine === false || (error.status && error.status < 500)) throw error;
        status('connecting', 'Waiting for the store server…');
        await new Promise(resolve => setTimeout(resolve, 800));
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  function requestSettings() {
    connection = 'connecting';
    status('connecting', 'Connecting to the store…');
    clearTimeout(phaseTimer);
    phaseTimer = setTimeout(() => status('connecting', 'Waiting for the store server…'), 3800);
    const request = fetchSettings();
    firstRequest = request;
    request.then(data => {
      clearTimeout(phaseTimer);
      connection = 'ready';
      publish(data);
      if (routeReady) leave();
      else status('opening', 'Opening the store…');
    }, () => {
      clearTimeout(phaseTimer);
      connection = 'offline';
      status('offline', 'Could not connect to the store. Please try again.');
    });
  }

  function mount() {
    const target = document.getElementById('startup-splash');
    const root = document.getElementById('root');
    if (!target?.querySelector('.startup-actions') || !root) return;
    observer.disconnect();
    splash = target;
    template = splash.cloneNode(true);
    splash.dataset.active = '';
    root.inert = true;
    paint(splash, brand);
    splash.querySelector('[data-startup-retry]').addEventListener('click', () => {
      requestSettings();
      window.dispatchEvent(new Event('smartmart-startup-retry'));
    });
    splash.querySelector('[data-startup-continue]').addEventListener('click', leave);
    if (connection === 'offline') status('offline', 'Could not connect to the store. Please try again.');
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
  window.addEventListener('error', event => {
    if (!routeReady && event.target?.tagName === 'SCRIPT') window.smartmartStartup?.routeFailed();
  }, true);
  window.smartmartStartup = {
    takeSettings() { const request = firstRequest; firstRequest = undefined; return request; },
    isDismissed() { return dismissed; },
    publish,
    routeReady() {
      routeReady = true;
      if (connection === 'ready') {
        leave();
        return;
      }
      if (connection === 'offline') status('offline', 'Could not connect to the store. Please try again.');
      // The route can show progress and retry its own requests after the splash leaves.
      releaseTimer ??= setTimeout(leave, 8000);
    },
    routeFailed() {
      routeErrored = true;
      clearTimeout(releaseTimer);
      clearTimeout(bundleTimer);
      clearTimeout(phaseTimer);
      status('reload', 'The application could not open. Reload the page to try again.');
    },
    motionTarget() { return !dismissed && brand.animations ? splash?.querySelector('.startup-ambient') : null; },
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
