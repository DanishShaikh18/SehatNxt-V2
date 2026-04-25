import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  isAuthenticated,
  resolveOnboardingRedirect,
  resolveLifecycleDestination,
  LS,
} from '@/lib/approvalPipeline';

/** Authenticated users only; redirects into the correct pipeline step. */
export function AuthGate() {
  const location = useLocation();
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  const next = resolveOnboardingRedirect(location.pathname, location.state);
  if (next) {
    return <Navigate to={next.to} replace state={next.state} />;
  }
  return <Outlet />;
}

/** Login / register — bounce signed-in users into the pipeline. */
export function GuestOnly({ children }) {
  if (isAuthenticated()) {
    const dest = resolveLifecycleDestination();
    return <Navigate to={dest.to} replace state={dest.state} />;
  }
  return children;
}

/** Main doctor (clinic owner) only — staff list & clinic settings. */
export function OwnerOnly({ children }) {
  const role = localStorage.getItem(LS.user_role);
  if (role !== 'owner') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
