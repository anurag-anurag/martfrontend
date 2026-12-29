(() => {
  const customerKey = 'smartmart-theme';
  const staffKey = 'smartmart-staff-theme';
  const values = ['light', 'dark', 'system'];
  const media = matchMedia('(prefers-color-scheme: dark)');
  const temporary = {};
  const staffRoute = () => /^\/admin(?:\/|$)/i.test(location.pathname);
  const key = () => staffRoute() ? staffKey : customerKey;
  const saved = name => {
    try { return localStorage.getItem(name); } catch { return null; }
  };
  let fallback = 'system';
  try {
    const cached = JSON.parse(saved('smartmart-public-branding') || 'null');
    if (values.includes(cached?.theme)) fallback = cached.theme;
  } catch { /* An older or unavailable cache leaves the system setting in effect. */ }

  function current() {
    const preference = temporary[key()] ?? saved(key());
    if (values.includes(preference)) return preference;
    const legacy = staffRoute() && saved(customerKey);
    if (values.includes(legacy)) return legacy;
    return fallback;
  }

  const mobileMedia = matchMedia('(max-width: 1024px), (max-width: 1180px) and (pointer: coarse)');
  function apply(storePreference) {
    if (values.includes(storePreference)) fallback = storePreference;
    const staff = staffRoute();
    const preference = current();
    const dark = preference === 'dark' || (preference === 'system' && media.matches);
    const { documentElement: root } = document;
    root.dataset.portal = staff ? 'staff' : 'customer';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.preference = preference;
    root.classList.toggle('dark', dark);
    if (staff && mobileMedia.matches) root.setAttribute('data-admin-mobile', 'true');
    else root.removeAttribute('data-admin-mobile');
    const fallbackSurface = staff && mobileMedia.matches
      ? (dark ? '#19181F' : '#F1F0EC')
      : (!staff && mobileMedia.matches ? (dark ? '#111315' : '#F5F6F8') : (dark ? '#211D2C' : '#FFF8E7'));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      getComputedStyle(root).getPropertyValue('--surface').trim() || fallbackSurface);
  }

  function set(preference) {
    if (!values.includes(preference)) return;
    try { localStorage.setItem(key(), preference); } catch { temporary[key()] = preference; }
    apply();
    window.dispatchEvent(new Event('store-theme'));
  }

  apply();
  window.smartmartTheme = { current, apply, set };
  window.addEventListener('store-theme', () => apply());
  window.addEventListener('storage', event => {
    if (event.key === customerKey || event.key === staffKey || event.key === null) apply();
  });
  media.addEventListener('change', () => apply());
  mobileMedia.addEventListener('change', () => apply());
})();
