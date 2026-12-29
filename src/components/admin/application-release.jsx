import { useQuery } from '@tanstack/react-query';
import { Smartphone } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { ADMIN_VERSION_CODE, isNativeAdmin } from '../../services/admin-native.js';
import { getStoreWebOrigin } from '../../services/runtime.js';
import { openExternalUrl } from '../../services/native-app.js';
import { message } from '../../store/kiosk.js';
import { ApkDownloadButton } from '../common/apk-download-button.jsx';

export function AdminApplicationRelease({ profileOpen }) {
  const native = isNativeAdmin();
  const downloadInfo = useId();
  const [dismissed, setDismissed] = useState(null);
  const [opening, setOpening] = useState(false);
  const lastCheck = useRef(0);
  const query = useQuery({ queryKey: ['admin', 'application-release'], enabled: Boolean(profileOpen || native),
    queryFn: ({ signal }) => api('/admin/application/release', { signal }), staleTime: 60000,
    refetchInterval: native ? 5 * 60000 : false, retry: false });
  const { refetch } = query;
  useEffect(() => {
    if (!native) return;
    const check = event => {
      if (!event.detail?.active && !event.detail?.online) return;
      const now = Date.now();
      if (now - lastCheck.current < 5000) return;
      lastCheck.current = now;
      void refetch({ cancelRefetch: false });
    };
    window.addEventListener('smartmart-app-state', check);
    window.addEventListener('smartmart-network-change', check);
    return () => {
      window.removeEventListener('smartmart-app-state', check);
      window.removeEventListener('smartmart-network-change', check);
    };
  }, [native, refetch]);
  const release = query.data;
  if (native) {
    if (release?.status !== 'ready' || release.versionCode <= ADMIN_VERSION_CODE || release.versionCode === dismissed) return null;
    return <div className="admin-app-update" role="status">
      <Smartphone size={17} aria-hidden="true"/><span><strong>Admin update available</strong> · v{release.versionName}</span>
      <button type="button" className="primary" disabled={opening} onClick={async () => {
        setOpening(true);
        const opened = await openExternalUrl(`${getStoreWebOrigin()}/admin/more?app=download`);
        setOpening(false);
        if (!opened) message('Could not open the update. Try again.', 'error');
      }}>{opening?'Opening…':'Download update'}</button>
      <button type="button" className="text-button" onClick={() => setDismissed(release.versionCode)}>Later</button>
    </div>;
  }
  if (!profileOpen) return null;
  return <div className="admin-app-download">
    {query.isPending ? <p className="admin-app-download-info" role="status">Checking for the Admin app…</p>
      : query.isError ? <button type="button" className="secondary admin-app-download-button" onClick={() => void query.refetch()}>Retry Admin app check</button>
      : release?.status !== 'ready' ? <p className="admin-app-download-info">Admin APK release pending.</p>
      : <>
        <ApkDownloadButton href="/api/v1/admin/application/release/apk" label="Download Admin App" className="secondary admin-app-download-button" descriptionId={downloadInfo}/>
        <p id={downloadInfo} className="admin-app-download-info">
          <strong>Android APK · v{release.versionName} · {(release.fileSizeBytes / 1048576).toFixed(2)} MiB</strong>
          <span>Open the APK on your Android device to install.</span>
        </p>
      </>}
  </div>;
}
