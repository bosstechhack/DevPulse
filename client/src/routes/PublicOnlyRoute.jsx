import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import FullPageLoader from '../components/ui/FullPageLoader.jsx';

// Login and registration: signed-in users are sent on to where they were going.
export default function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (isAuthenticated) return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;
  return <Outlet />;
}
