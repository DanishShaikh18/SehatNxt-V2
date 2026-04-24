import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, ListOrdered, UserPlus, Search, Coffee } from 'lucide-react';

const linkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
    isActive ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
  }`;

export default function DeskLayout() {
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Front desk</p>
            <h1 className="text-xl font-black text-slate-900">Reception</h1>
          </div>
          <nav className="flex flex-wrap gap-2">
            <NavLink to="/desk" end className={linkClass}>
              <LayoutDashboard size={18} />
              Dashboard
            </NavLink>
            <NavLink to="/desk/queue" className={linkClass}>
              <ListOrdered size={18} />
              Live queue
            </NavLink>
            <NavLink to="/desk/assign" className={linkClass}>
              <UserPlus size={18} />
              Assign
            </NavLink>
            <NavLink to="/desk/patients" className={linkClass}>
              <Search size={18} />
              Search
            </NavLink>
            <NavLink to="/desk/breaks" className={linkClass}>
              <Coffee size={18} />
              Breaks
            </NavLink>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </div>
    </div>
  );
}
