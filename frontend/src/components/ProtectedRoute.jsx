import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from './LoadingSpinner';

export function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen label="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          This area requires {roles.join(' or ')} permissions. You are signed in as{' '}
          <span className="font-semibold capitalize">{user.role}</span>.
        </p>
      </div>
    );
  }

  return children;
}
