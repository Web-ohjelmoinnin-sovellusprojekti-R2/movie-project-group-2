import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthProvider';
import { useTranslation } from 'react-i18next';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const {t} = useTranslation();

  if (loading) return null

    if (!user) {
      return (
        <Navigate
          to="/login"
          replace
          state={{
            from: location,
            message: 'warningLogin.warning'
          }}
        />
      )
  }

  return <Outlet />
}