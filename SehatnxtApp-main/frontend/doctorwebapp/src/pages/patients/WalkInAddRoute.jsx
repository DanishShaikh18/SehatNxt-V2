import { Navigate } from 'react-router-dom';
import { useUserRole } from '@/context/UserRoleContext';
import WalkInAdd from './WalkInAdd';

/** Receptionists use queue workflows only — dedicated walk-in page is disabled. */
export default function WalkInAddRoute() {
  const { isReceptionist } = useUserRole();
  if (isReceptionist) {
    return <Navigate to="/dashboard/queue" replace />;
  }
  return <WalkInAdd />;
}
