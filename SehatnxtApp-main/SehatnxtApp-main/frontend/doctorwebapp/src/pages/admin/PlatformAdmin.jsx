import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, X } from 'lucide-react';
import { toast } from 'sonner';
import { MOCK_PENDING_DOCTORS, MOCK_PLATFORM_ADMIN } from '../../lib/mockCredentials';

export default function PlatformAdmin() {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem('platform_admin_ok') === '1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rows, setRows] = useState(MOCK_PENDING_DOCTORS);

  const login = (e) => {
    e.preventDefault();
    if (
      email.trim().toLowerCase() === MOCK_PLATFORM_ADMIN.email.toLowerCase() &&
      password === MOCK_PLATFORM_ADMIN.password
    ) {
      sessionStorage.setItem('platform_admin_ok', '1');
      setAuthed(true);
      toast.success('Signed in as platform admin');
    } else {
      toast.error('Invalid admin credentials');
    }
  };

  const approve = (id) => {
    setRows((r) => r.filter((x) => x.id !== id));
    toast.success('Doctor approved (mock)');
  };

  const reject = (id) => {
    setRows((r) => r.filter((x) => x.id !== id));
    toast.message('Registration rejected (mock)');
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Platform Admin</h1>
          <p className="text-sm text-slate-500 mt-1">Authority: Platform Admin</p>
          <form onSubmit={login} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-600">Email</label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={MOCK_PLATFORM_ADMIN.email}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Password</label>
              <input
                type="password"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-bold text-white"
            >
              Sign in
            </button>
          </form>
          <p className="text-[11px] text-slate-500 mt-4">
            Demo password: <span className="font-mono">{MOCK_PLATFORM_ADMIN.password}</span>
          </p>
          <Link to="/login" className="text-sm text-blue-600 font-semibold mt-4 inline-block hover:underline">
            ← Clinic login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-sm font-bold text-blue-600">Authority: Platform Admin</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Pending Doctors</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-800">
              {rows.length}
            </span>
            <button
              type="button"
              className="text-sm font-semibold text-blue-600 hover:underline"
              onClick={() => {
                sessionStorage.removeItem('platform_admin_ok');
                setAuthed(false);
              }}
            >
              Log out
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Specialization</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3">Requested On</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                    <td className="px-4 py-3 text-slate-600">{r.email}</td>
                    <td className="px-4 py-3 text-slate-600">{r.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{r.specialization}</td>
                    <td className="px-4 py-3 text-slate-600">{r.experience}</td>
                    <td className="px-4 py-3 text-slate-600">{r.requestedOn}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                          title="View"
                          onClick={() => toast.message(`View details: ${r.name} (mock)`)}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => approve(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => reject(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && (
            <p className="text-center text-slate-500 py-12 text-sm">No pending doctors.</p>
          )}
        </div>
      </div>
    </div>
  );
}
