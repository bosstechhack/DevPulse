import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import FullPageLoader from '../components/ui/FullPageLoader.jsx';
import SessionRestoreError from '../components/ui/SessionRestoreError.jsx';

// Renders child routes only for signed-in users; others go to /login and come back afterwards.
export default function ProtectedRoute() {
  const { isAuthenticated, loading, restoreError, signedOut } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  // The saved session could not be checked (server unavailable): offer a retry, not the login page.
  if (!isAuthenticated && restoreError) return <SessionRestoreError />;
  // After an explicit sign-out, don't remember the page: the next person to sign in may be someone else.
  if (!isAuthenticated) return <Navigate to="/login" replace state={signedOut ? null : { from: location }} />;
  return <Outlet />;
}
