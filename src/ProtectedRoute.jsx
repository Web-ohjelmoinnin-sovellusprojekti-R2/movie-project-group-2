import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthProvider';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation()

  if (loading) return null

    if (!user) {
      return (
        <Navigate
          to="/login"
          replace
          state={{
            from: location,
            message: 'Sinulla ei ole pääsyä tälle sivulle. Kirjaudu sisään jatkaaksesi.'
          }}
        />
      )
  }

  return <Outlet />
}