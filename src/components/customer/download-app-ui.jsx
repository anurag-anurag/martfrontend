import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { ArrowRight, Check, CheckCircle2, Download, RefreshCw, Share, SquarePlus, X } from 'lucide-react';
import { Dialog } from '../ui/index.jsx';
import { APP_NAME, APP_VERSION_CODE, getStoreWebOrigin, isCapacitorApp } from '../../services/runtime.js';
import { fetchAppRelease } from '../../services/app-release.js';
import { isInstalledWebApp } from '../../services/platform.js';
import { openExternalUrl } from '../../services/native-app.js';
import { phrase } from '../../utils/kiosk.js';
import { message } from '../../store/kiosk.js';
import '../../styles/app-download.css';

const PROMO_DISMISSED_KEY = 'surya-app-promo-dismissed';
const UPDATE_DISMISSED_KEY = 'surya-app-update-later';

export function SmartphoneDownloadIcon({ size = 19, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="2" width="12" height="20" rx="2.4" />
      <path d="M12 7v6" />
      <path d="m9.5 10.5 2.5 2.5 2.5-2.5" />
      <path d="M10.5 18h3" />
    </svg>
  );
}

export function getAppleMobileDevice() {
  if (typeof navigator === 'undefined') return null;
  const userAgent = navigator.userAgent || '';
  if (/iPad/i.test(userAgent)) return 'iPad';
  if (/iPhone|iPod/i.test(userAgent)) return 'iPhone';
  const macProfile = navigator.platform === 'MacIntel' || /Macintosh/i.test(userAgent);
  return macProfile && navigator.maxTouchPoints > 1 ? 'iPad' : null;
}

export function detectDevicePlatform() {
  if (getAppleMobileDevice()) return 'ios';
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) return 'android';
  return 'desktop';
}

export function getAppDownloadLabel(locale, fallback = phrase(locale, 'Download App', 'ऐप डाउनलोड करें')) {
  if (isCapacitorApp()) return null;
  const device = getAppleMobileDevice();
  if (!device) return fallback;
  return isInstalledWebApp() ? null : phrase(locale, `Install on ${device}`, `${device} पर इंस्टॉल करें`);
}

export function useAppReleaseInfo(enabled = true) {
  return useQuery({
    queryKey: ['app-release'],
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: ({ signal }) => fetchAppRelease(signal),
  });
}

export function isPromoDismissedThisSession() {
  try {
    return sessionStorage.getItem(PROMO_DISMISSED_KEY) === '1';
  } catch {
    return true;
  }
}

export function markPromoDismissedThisSession() {
  try {
    sessionStorage.setItem(PROMO_DISMISSED_KEY, '1');
  } catch { /* Storage optional */ }
}

export function DownloadAppButton({ locale = 'en', onClick }) {
  const label = getAppDownloadLabel(locale);
  if (!label) return null;
  return (
    <button
      type="button"
      className="app-download-nav"
      data-apple-install={getAppleMobileDevice() || undefined}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <SmartphoneDownloadIcon size={19} />
      <span>{label}</span>
    </button>
  );
}

export function DesktopAppPromo({ locale, storeName, onOpen, hidden }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const [seconds, setSeconds] = useState(null);

  useEffect(() => {
    let delay;
    let countdown;
    function show() {
      delay = window.setTimeout(() => {
        setSeconds(3);
        let remaining = 3;
        countdown = window.setInterval(() => {
          remaining -= 1;
          const next = remaining || null;
          setSeconds((current) => current ? next : null);
          if (!remaining) window.clearInterval(countdown);
        }, 1000);
      }, 350);
    }
    if (!window.smartmartStartup || window.smartmartStartup.isDismissed()) show();
    else window.addEventListener('smartmart-startup-ready', show, { once: true });
    return () => {
      window.removeEventListener('smartmart-startup-ready', show);
      window.clearTimeout(delay);
      window.clearInterval(countdown);
    };
  }, []);

  if (!seconds || hidden) return null;
  return (
    <aside className="desktop-app-promo" aria-label={t('Android app available', 'एंड्रॉइड ऐप उपलब्ध है')}>
      <img src="/media/surya-icon-192.png" width={50} height={50} alt="" />
      <div className="min-w-0">
        <strong>{storeName || APP_NAME}</strong>
        <p>{t('Shop on your Android phone', 'अपने एंड्रॉइड फ़ोन पर खरीदारी करें')}</p>
        <button type="button" className="desktop-app-promo-action" onClick={() => { setSeconds(null); onOpen(); }}>
          {t('Get the app', 'ऐप डाउनलोड करें')} <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="desktop-app-promo-controls">
        <button type="button" aria-label={t('Close app reminder', 'ऐप सूचना बंद करें')} onClick={() => setSeconds(null)}>
          <X size={16} aria-hidden="true" />
        </button>
        <span aria-hidden="true">{seconds}s</span>
      </div>
      <span className="desktop-app-promo-progress" aria-hidden="true" />
    </aside>
  );
}

export function AppDownloadAction({ query, locale = 'en', onDownload }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const { data: release, isError, isPending, isFetching, refetch } = query;
  if (!isError && release?.downloadUrl) {
    return (
      <a href={release.downloadUrl} download className="primary app-download-action" onClick={onDownload}>
        <Download size={18} aria-hidden="true" />
        {t('Download App', 'ऐप डाउनलोड करें')}
      </a>
    );
  }
  if (isPending || isFetching) return <p className="text-sm text-muted" role="status">{t('Getting the download ready…', 'डाउनलोड तैयार हो रहा है…')}</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted" role="status">
      {t('Download is temporarily unavailable.', 'ऐप डाउनलोड अभी उपलब्ध नहीं है।')}
      <button type="button" className="text-button" onClick={() => { void refetch(); }}>{t('Retry', 'फिर कोशिश करें')}</button>
    </div>
  );
}

export function SafariInstallGuide({ device, storeName = APP_NAME, locale = 'en' }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const steps = [
    [Share, t('Tap Share', 'Share दबाएँ'), t('Use Safari’s toolbar or page menu.', 'Safari के टूलबार या पेज मेन्यू से खोलें।')],
    [SquarePlus, 'Add to Home Screen', device === 'iPad'
      ? t('Check More in the Share menu if needed.', 'ज़रूरत हो तो Share मेन्यू में More खोलें।')
      : t('Scroll down in the Share menu.', 'Share मेन्यू में नीचे स्क्रॉल करें।')],
    [Check, t('Tap Add', 'Add दबाएँ'), t('Turn on Open as Web App if shown.', 'अगर Open as Web App दिखे तो उसे चालू करें।')],
  ];
  return (
    <div className="safari-install-guide">
      <div className="app-download-brand safari-install-brand">
        <img src="/media/surya-icon-192.png" alt="" width={50} height={50} />
        <div>
          <strong>{storeName}</strong>
          <p>{t(`Add the store to your ${device} from Safari.`, `Safari से स्टोर को अपने ${device} पर जोड़ें।`)}</p>
        </div>
      </div>
      <ol className="safari-install-steps" role="list" aria-label={t('Safari installation steps', 'Safari में इंस्टॉल करने के चरण')}>
        {steps.map(([Icon, title, detail]) => (
          <li key={title}>
            <span className="safari-install-icon"><Icon size={17} aria-hidden="true" /></span>
            <div><strong>{title}</strong><p>{detail}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AppDownloadDialog({ open, onClose, settings, locale = 'en' }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const appleDevice = getAppleMobileDevice();
  const query = useAppReleaseInfo(open && !appleDevice && !isCapacitorApp());
  const { data: release } = query;
  const platform = useMemo(() => detectDevicePlatform(), []);
  const [qrUrl, setQrUrl] = useState('');

  const pageUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
      return `${window.location.origin}/download-app`;
    }
    return `${getStoreWebOrigin()}/download-app`;
  }, []);

  useEffect(() => {
    if (!open || platform !== 'desktop') return undefined;
    let active = true;
    QRCode.toDataURL(pageUrl, { width: 176, margin: 1 })
      .then((dataUrl) => {
        if (active) setQrUrl(dataUrl);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [open, platform, pageUrl]);

  if (!open || isCapacitorApp()) return null;

  const storeName = settings?.name || APP_NAME;
  if (appleDevice) {
    if (isInstalledWebApp()) return null;
    return (
      <Dialog title={getAppDownloadLabel(locale)} onClose={onClose} className="app-download-dialog">
        <SafariInstallGuide device={appleDevice} storeName={storeName} locale={locale} />
      </Dialog>
    );
  }

  const handleClose = () => {
    markPromoDismissedThisSession();
    onClose?.();
  };

  return (
    <Dialog
      title={t('Get the Android app', 'एंड्रॉइड ऐप डाउनलोड करें')}
      onClose={handleClose}
      className="app-download-dialog"
    >
      <div className="app-download-content">
        <div className="app-download-brand">
          <img src="/media/surya-icon-192.png" alt="" width={52} height={52} />
          <div>
            <strong>{storeName}</strong>
            <p>{t('For Android phones and tablets', 'एंड्रॉइड फ़ोन और टैबलेट के लिए')}{release?.fileSize && ` · ${release.fileSize}`}</p>
          </div>
        </div>
        <AppDownloadAction query={query} locale={locale} onDownload={markPromoDismissedThisSession} />
        {qrUrl && (
          <div className="app-download-qr">
            <img src={qrUrl} alt={t('Scan on Android phone to download app', 'डाउनलोड करने के लिए स्कैन करें')} width={76} height={76} />
            <p>{t('Scan with your Android phone to download it there.', 'फ़ोन पर डाउनलोड करने के लिए उससे स्कैन करें।')}</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}

export function AppUpdatePrompt({ locale = 'en' }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const native = isCapacitorApp();
  const { data: release } = useAppReleaseInfo(native);
  const [dismissedVersion, setDismissedVersion] = useState(() => {
    try {
      return Number(sessionStorage.getItem(UPDATE_DISMISSED_KEY) || 0);
    } catch {
      return 0;
    }
  });

  if (!native || !release?.updateAvailable || !release?.downloadUrl) return null;
  if (release.versionCode <= APP_VERSION_CODE || release.versionCode === dismissedVersion) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(UPDATE_DISMISSED_KEY, String(release.versionCode)); } catch { /* Optional */ }
    setDismissedVersion(release.versionCode);
  };

  return (
    <Dialog
      title={t('Update available', 'नया अपडेट उपलब्ध है')}
      subtitle={`${APP_NAME} · v${release.versionName}${release.fileSize ? ` · ${release.fileSize}` : ''}`}
      onClose={dismiss}
      className="max-w-sm"
    >
      <div className="grid gap-3">
        {release.changelog?.length > 0 && (
          <div className="rounded-2xl border border-line bg-soft/60 p-3">
            <strong className="text-xs font-bold uppercase tracking-wide text-muted">
              {t("What's new", 'नया क्या है')}
            </strong>
            <ul className="mt-1.5 grid gap-1 text-xs leading-relaxed text-ink">
              {release.changelog.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="primary flex-1 justify-center"
            onClick={async () => {
              if (!await openExternalUrl(release.downloadUrl)) {
                message(t('Could not open the update. Try again.', 'अपडेट नहीं खुला। फिर कोशिश करें।'));
              }
            }}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{t('Update now', 'अभी अपडेट करें')}</span>
          </button>
          <button type="button" className="secondary" onClick={dismiss}>
            {t('Later', 'बाद में')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
