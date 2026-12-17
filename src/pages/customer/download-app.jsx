import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { APP_NAME } from '../../services/runtime.js';
import { isInstalledWebApp } from '../../services/platform.js';
import { AppDownloadAction, SafariInstallGuide, getAppleMobileDevice, useAppReleaseInfo } from '../../components/customer/download-app-ui.jsx';

export default function DownloadAppPage() {
  const appleDevice = getAppleMobileDevice();
  const query = useAppReleaseInfo(!appleDevice);
  const fileSize = query.data?.fileSize;

  return (
    <main className="app-download-page">
      <Link to="/" className="secondary inline-flex items-center gap-2 justify-self-start">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to store
      </Link>
      <section className="app-download-page-card">
        {appleDevice ? (
          isInstalledWebApp() ? <h1 className="font-bold text-ink">{APP_NAME}</h1> : (
            <>
              <h1 className="text-lg font-bold text-ink">Install on {appleDevice}</h1>
              <SafariInstallGuide device={appleDevice} />
            </>
          )
        ) : (
          <>
            <header className="app-download-brand">
              <img src="/media/surya-icon-192.png" alt="" width={56} height={56} />
              <div>
                <h1>{APP_NAME}</h1>
                <p>For Android phones and tablets{fileSize && ` · ${fileSize}`}</p>
              </div>
            </header>
            <AppDownloadAction query={query} />
            <p className="text-sm text-muted">After downloading, open the file from Downloads and follow Android’s installation prompts.</p>
          </>
        )}
      </section>
    </main>
  );
}
