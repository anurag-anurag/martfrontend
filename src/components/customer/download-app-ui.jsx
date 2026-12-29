import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { ApkDownloadButton } from '../common/apk-download-button.jsx';
import { Dialog } from '../ui/index.jsx';
import { APP_NAME, APP_VERSION_CODE, isCapacitorApp } from '../../services/runtime.js';
import { fetchAppRelease } from '../../services/app-release.js';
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

export function canDownloadAndroidApp() {
  return typeof navigator !== 'undefined' && !isCapacitorApp() &&
    (/Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android');
}

export function getAppDownloadLabel(locale, fallback = phrase(locale, 'Download App', 'ऐप डाउनलोड करें')) {
  return canDownloadAndroidApp() ? fallback : null;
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
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <SmartphoneDownloadIcon size={19} />
      <span>{label}</span>
    </button>
  );
}

export function AppDownloadAction({ query, locale = 'en', onDownload }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const { data: release, isError, isPending, isFetching, refetch } = query;
  if (!isError && release?.downloadUrl) {
    return (
      <ApkDownloadButton href={release.downloadUrl} className="primary app-download-action" onDownload={onDownload}
        label={t('Download App', 'ऐप डाउनलोड करें')}
        cooldownLabel={seconds => t(`Download requested · ${seconds}s`, `डाउनलोड का अनुरोध · ${seconds} सेकंड`)}/>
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

export function AppDownloadDialog({ open, onClose, settings, locale = 'en' }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const available = canDownloadAndroidApp();
  const query = useAppReleaseInfo(open && available);
  if (!open || !available) return null;

  const storeName = settings?.name || APP_NAME;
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
            <p>{t('For Android phones and tablets', 'एंड्रॉइड फ़ोन और टैबलेट के लिए')}{query.data?.fileSize && ` · ${query.data.fileSize}`}</p>
          </div>
        </div>
        <AppDownloadAction query={query} locale={locale} onDownload={markPromoDismissedThisSession} />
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
