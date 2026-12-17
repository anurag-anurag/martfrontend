import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Failure, Skeleton, defaultSettings, useSession, useSettings } from '../components/ui/index.jsx';
import { StaffLogin } from '../pages/auth/staff.jsx';
import { Workspace } from '../layouts/staff.jsx';

export default function Admin() {
  const location=useLocation();
  const session = useSession();
  const settings = useSettings();
  const store = settings.data || defaultSettings;
  const user = session.data;
  return (
    <Routes>
      <Route path="login" element={<StaffLogin user={user} store={store} />} />
      <Route
        path="*"
        element={
          session.isPending ? (
            <div data-store-3d="" className="mx-auto max-w-4xl px-5 py-16 text-center text-sm font-semibold text-muted">
              <Skeleton count={3} />
            </div>
          ) : session.isError ? (
            <Failure query={session} />
          ) : user && user.role !== "Customer" ? (
            <Workspace user={user} store={store} />
          ) : (
            <Navigate to="/admin/login" state={{from:location.pathname+location.search}} replace />
          )
        }
      />
    </Routes>
  );
}
