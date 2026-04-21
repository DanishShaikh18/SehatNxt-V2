import { useMemo } from 'react';
import { Bell } from 'lucide-react';
import { readUserData } from '@/lib/approvalPipeline';

export default function MobileDoctorHeader() {
  const displayName = useMemo(() => {
    const u = readUserData();
    return (u.name || u.email || 'Doctor').trim() || 'Doctor';
  }, []);

  const initial = displayName[0]?.toUpperCase() || 'D';

  return (
    <div className="relative z-10 block rounded-b-[2.5rem] bg-blue-600 px-6 pb-12 pt-6 shadow-lg md:hidden">
      <div className="mb-4 flex items-center justify-between text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/20">
            <span className="text-lg font-bold">{initial}</span>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-100">Welcome back</p>
            <h1 className="text-lg font-bold leading-none">{displayName}</h1>
          </div>
        </div>
        <button
          type="button"
          className="relative rounded-full bg-white/20 p-2 transition-colors hover:bg-white/30"
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full border border-white bg-red-400" />
        </button>
      </div>
    </div>
  );
}
