/**
 * Custom duotone & state-aware mobile app vector icon system for Surya General Store.
 * Sized consistently (22-24px primary nav, 18-22px controls) with clear active/inactive visual weights.
 */

export function NavHomeIcon({ active = false, size = 23 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 10.4L11.15 4.2a1.35 1.35 0 0 1 1.7 0l7.65 6.2a1.5 1.5 0 0 1 .55 1.16V19a2 2 0 0 1-2 2h-4.25v-5.3a1.5 1.5 0 0 0-1.5-1.5h-2.6a1.5 1.5 0 0 0-1.5 1.5V21H5a2 2 0 0 1-2-2v-7.44c0-.45.2-.88.55-1.16Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.18 : 0}
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinejoin="round"
      />
      <path
        d="M9.5 21v-5.2a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3V21"
        stroke="currentColor"
        strokeWidth={active ? 2.1 : 1.75}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NavCategoriesIcon({ active = false, size = 23 }) {
  const fillOpacity = active ? 0.22 : 0;
  const sw = active ? 2 : 1.75;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.2" y="3.2" width="7.8" height="7.8" rx="2.3" fill={active ? 'currentColor' : 'none'} fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
      <rect x="13" y="3.2" width="7.8" height="7.8" rx="3.9" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.9 : 0.15} stroke="currentColor" strokeWidth={sw} />
      <rect x="3.2" y="13" width="7.8" height="7.8" rx="2.3" fill={active ? 'currentColor' : 'none'} fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
      <rect x="13" y="13" width="7.8" height="7.8" rx="2.3" fill={active ? 'currentColor' : 'none'} fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
    </svg>
  );
}

export function NavBagIcon({ active = false, size = 23 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.2 8.25h13.6l1.05 10.6a2 2 0 0 1-1.99 2.2H6.14a2 2 0 0 1-1.99-2.2l1.05-10.6Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinejoin="round"
      />
      <path
        d="M8.75 8.2V6.9a3.25 3.25 0 0 1 6.5 0v1.3"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
      />
      <path
        d="M9.5 12.2h5"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.65}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NavAccountIcon({ active = false, size = 23 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle
        cx="12"
        cy="8.3"
        r="3.7"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.24 : 0}
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
      />
      <path
        d="M4.8 19.6c.8-3.45 3.7-5.2 7.2-5.2s6.4 1.75 7.2 5.2"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.16 : 0}
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AppBackIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15.2 5.4L8.6 12l6.6 6.6"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppSearchIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.7" cy="10.7" r="6.7" stroke="currentColor" strokeWidth="1.95" />
      <path d="M15.8 15.8L20.5 20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function AppSparkleIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5C12.8 7.5 16.5 11.2 21.5 12C16.5 12.8 12.8 16.5 12 21.5C11.2 16.5 7.5 12.8 2.5 12C7.5 11.2 11.2 7.5 12 2.5Z"
        fill="currentColor"
      />
      <circle cx="18.6" cy="5.4" r="1.5" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function AppFilterIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 6.5h16M7 12h10M10 17.5h4" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" />
      <circle cx="9.2" cy="6.5" r="1.7" fill="currentColor" />
      <circle cx="15" cy="12" r="1.7" fill="currentColor" />
    </svg>
  );
}

export function AppBillsIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 3.8h13v16.4l-2.4-1.5-2.1 1.5-2-1.5-2 1.5-2.1-1.5-2.4 1.5V3.8Z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9 8.5h6M9 12.2h6M9 15.8h3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AppShareIcon({ size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="17.5" cy="5.6" r="2.6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="6.2" cy="12" r="2.6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.5" cy="18.4" r="2.6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.6 10.7l6.4-3.7M8.6 13.3l6.4 3.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AppHeartIcon({ filled = false, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 20.2S4.2 15.1 4.2 9.4A4.4 4.4 0 0 1 12 6.65a4.4 4.4 0 0 1 7.8 2.75c0 5.7-7.8 10.8-7.8 10.8Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}
