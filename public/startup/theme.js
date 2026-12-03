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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      staff ? (dark ? '#101113' : '#F6F6F4') : (dark ? '#100E16' : '#F8F5EF'));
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
})();
