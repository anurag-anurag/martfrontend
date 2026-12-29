import { lazy, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { ThemeProvider, Toasts } from './components/ui/index.jsx';
import { AdminPageLoading } from './components/admin/loading.jsx';
import { useAppViewport } from './hooks/store-app.js';
import { initNativeShell } from './services/native-app.js';
import { message } from './store/kiosk.js';
import { shareStaffFile } from './services/admin-files.js';
import './styles/index.css';
import './styles/store-app.css';
import './styles/admin-app.css';
import './styles/select.css';
import './styles/admin-mobile-app.css';
import './styles/admin-android.css';

const Admin = lazy(() => import('./routes/staff.jsx'));
const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: false } } });

function NativeWorkspace() {
  const { pathname } = useLocation();
  useAppViewport();
  useEffect(() => { window.smartmartTheme?.apply(); }, [pathname]);
  useEffect(() => {
    const download = event => {
      const link = event.target.closest?.('a[href^="/api/"]');
      if (!link || !/^\/api\/(?:v1\/)?admin\//.test(link.getAttribute('href'))) return;
      event.preventDefault();
      void shareStaffFile(link.getAttribute('href')).catch(error => message(error.message, 'error'));
    };
    document.addEventListener('click', download);
    return () => document.removeEventListener('click', download);
  }, []);
  useEffect(() => initNativeShell({
    onDismissTopLayer: () => {
      if (document.querySelector('dialog[open]')) return false;
      const event = new CustomEvent('surya-admin-back', { cancelable: true });
      if (!window.dispatchEvent(event)) return true;
      if (window.history.state?.idx > 0) window.history.back();
      else if (window.confirm('Close Surya Store Admin?')) void CapacitorApp.exitApp();
      return true;
    },
  }), []);
  return <>
    <Suspense fallback={<main><AdminPageLoading path={pathname} shell /></main>}>
      <Routes>
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
    <Toasts />
  </>;
}

createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={client}><ThemeProvider><BrowserRouter><NativeWorkspace /></BrowserRouter></ThemeProvider></QueryClientProvider>,
);
