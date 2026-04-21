import { Link, useNavigate } from 'react-router-dom';
import { Bell, Search } from 'lucide-react';
import { useMemo } from 'react';
import { readUserData } from '@/lib/approvalPipeline';
import logo from '../../../assets/public/Sehatnxtlogo.png';
import { useDashboardSearch } from '@/context/DashboardSearchContext';
import { useUserRole } from '@/context/UserRoleContext';

export default function TopBar() {
  const navigate = useNavigate();
  const { searchQuery, setSearchQuery } = useDashboardSearch();
  const { role } = useUserRole();

  const initials = useMemo(() => {
    const u = readUserData();
    const name = (u.name || u.email || 'DR').trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 2);
    }
    return name.slice(0, 2).toUpperCase() || 'DR';
  }, []);

  const profileHref = role === 'receptionist' ? '/dashboard' : '/dashboard/profile';

  const searchInput = (
    <div className="flex w-full items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 transition-all focus-within:border-blue-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100 md:max-w-md">
      <Search size={18} className="shrink-0 text-slate-400" />
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            navigate('/dashboard/patients');
          }
        }}
        placeholder="Search patients, appointments..."
        className="ml-2 w-full border-none bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
        aria-label="Search patients and appointments"
        autoComplete="off"
      />
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:h-16 md:px-8">
        <Link to="/dashboard" className="shrink-0 md:hidden">
          <img src={logo} alt="Sehat Nxt+" className="h-9 w-auto max-w-[200px] object-contain object-left" />
        </Link>

        <div className="hidden min-w-0 flex-1 md:flex md:justify-start">{searchInput}</div>

        <div className="flex shrink-0 items-center gap-3 md:ml-auto">
          <button
            type="button"
            className="relative rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-50"
            aria-label="Notifications"
          >
            <Bell size={20} />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full border border-white bg-red-500" />
          </button>

          <Link
            to={profileHref}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-blue-200 bg-blue-100 text-sm font-bold text-blue-700 transition-all hover:ring-2 hover:ring-blue-100"
          >
            {initials}
          </Link>
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 pb-3 md:hidden">{searchInput}</div>
    </header>
  );
}
