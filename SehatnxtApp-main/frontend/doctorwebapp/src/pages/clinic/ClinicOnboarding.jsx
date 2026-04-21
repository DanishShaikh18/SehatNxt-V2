import { Link } from 'react-router-dom';
import { Building2, UserPlus } from 'lucide-react';

export default function ClinicOnboarding() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Connect your clinic</h1>
        <p className="text-sm text-slate-600 mt-2">
          Platform verification is complete. Create a new hospital or join an existing one as staff.
        </p>
        <div className="mt-8 grid gap-4">
          <Link
            to="/onboarding/create-clinic"
            className="flex items-center gap-4 rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:bg-blue-50/50 transition-colors"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500 text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-slate-900">Create hospital</p>
              <p className="text-xs text-slate-500">Register as Main Doctor / Owner</p>
            </div>
          </Link>
          <Link
            to="/onboarding/join-clinic"
            className="flex items-center gap-4 rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:bg-blue-50/50 transition-colors"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-violet-500 text-white">
              <UserPlus className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-slate-900">Join existing clinic</p>
              <p className="text-xs text-slate-500">Request access from the Hospital Owner</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
