import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  UserPlus,
  UserCheck,
  ShieldCheck,
  Mail,
  CheckCircle,
  XCircle,
  Building2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  getPendingJoins,
  markEmailClinicApproved,
  removePendingJoinByEmail,
  addActiveStaffMember,
  getActiveStaffForClinic,
  getClinicById,
} from '../../lib/approvalPipeline'
import { MOCK_CLINICS } from '../../lib/mockCredentials'

const SEED_C1_ACTIVE = [
  {
    id: 'seed-1',
    name: 'Dr. Banku',
    email: 'joining@clinic.com',
    role: 'doctor',
    spec: 'Cardiology',
    regNo: 'RJ4521',
    status: 'Active',
  },
  {
    id: 'seed-2',
    name: 'Priya Reception',
    email: 'reception@clinic.com',
    role: 'receptionist',
    spec: 'Front desk',
    regNo: '—',
    status: 'Active',
  },
]

export default function StaffManagement() {
  const navigate = useNavigate()
  const ownerClinicId = localStorage.getItem('clinic_id')
  const clinicMeta = getClinicById(ownerClinicId)
  const [version, setVersion] = useState(0)

  const pendingForClinic = useMemo(() => {
    return getPendingJoins().filter(
      (r) => r.clinicId === ownerClinicId && r.status === 'pending'
    )
  }, [ownerClinicId, version])

  const activeStaff = useMemo(() => {
    const stored = getActiveStaffForClinic(ownerClinicId)
    if (stored.length > 0) return stored
    if (ownerClinicId === 'c1') return SEED_C1_ACTIVE
    return []
  }, [ownerClinicId, version])

  useEffect(() => {
    if (localStorage.getItem('user_role') !== 'owner') {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1)
    const onFocus = () => bump()
    window.addEventListener('focus', onFocus)
    const id = setInterval(bump, 60_000)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const refresh = () => setVersion((v) => v + 1)

  const handleApprove = (request) => {
    const email = request.email
    markEmailClinicApproved(email)
    removePendingJoinByEmail(email)
    addActiveStaffMember(ownerClinicId, {
      name: request.name,
      email,
      role: request.role,
      spec: request.specialization || '—',
      regNo: request.registrationNumber || '—',
      status: 'Active',
    })
    toast.success(`${request.name} approved for your clinic`)
    refresh()
  }

  const handleReject = (request) => {
    removePendingJoinByEmail(request.email)
    toast.message(`Request removed for ${request.email}`)
    refresh()
  }

  const clinicLabel =
    clinicMeta?.name || MOCK_CLINICS.find((c) => c.id === ownerClinicId)?.name || ownerClinicId || 'Your clinic'

  return (
    <div className="min-h-screen space-y-12 bg-[#F9FAFB] p-6 font-jakarta md:p-12">
      <header>
        <h1 className="text-5xl font-[900] italic tracking-tighter text-slate-950 md:text-6xl">Staff Command</h1>
        <p className="mt-3 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">
          <Building2 size={14} /> {clinicLabel}
        </p>
      </header>

      <section className="space-y-6">
        <h2 className="ml-1 flex items-center gap-2 text-sm font-black uppercase tracking-[0.4em] text-blue-600">
          <UserPlus size={18} /> Pending join requests
        </h2>
        <p className="ml-1 text-xs font-bold text-slate-500">
          Platform-verified professionals awaiting owner authorization (auto-refresh / 10s).
        </p>

        {pendingForClinic.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {pendingForClinic.map((staff) => (
              <div
                key={staff.id || staff.email}
                className="group flex flex-col gap-6 rounded-[48px] border border-slate-100 bg-white p-6 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)] transition-all hover:border-blue-500/25 md:flex-row md:items-center md:justify-between md:p-8"
              >
                <div className="flex items-start gap-6 min-w-0">
                  <div className="w-14 h-14 md:w-16 md:h-16 bg-blue-50 rounded-3xl flex items-center justify-center text-blue-600 shrink-0">
                    {staff.role === 'receptionist' ? <Users size={28} /> : <ShieldCheck size={28} />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-black text-lg md:text-xl text-slate-800 italic">{staff.name}</h3>
                      <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-lg text-[9px] font-black uppercase tracking-widest">
                        {staff.role}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-slate-500 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <Mail size={12} className="shrink-0" />{' '}
                        <span className="truncate">{staff.email}</span>
                      </span>
                      <span>Spec: {staff.specialization || '—'}</span>
                      <span>Reg: {staff.registrationNumber || '—'}</span>
                    </div>
                    <p className="text-[10px] text-slate-300 font-black uppercase tracking-widest mt-2">
                      Requested {staff.requestedAt?.slice(0, 10) || '—'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleApprove(staff)}
                    className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-black uppercase tracking-widest text-white shadow-[0_30px_90px_-20px_rgba(16,185,129,0.25)] transition-all hover:bg-emerald-500 active:scale-95 md:px-8 md:py-4"
                  >
                    <CheckCircle size={16} /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReject(staff)}
                    className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3 text-xs font-black uppercase tracking-widest text-red-500 transition-all hover:bg-red-50 active:scale-95 md:px-8 md:py-4"
                  >
                    <XCircle size={16} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[48px] border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
            <p className="text-slate-300 font-black italic uppercase tracking-widest text-sm">
              No pending join requests
            </p>
          </div>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="text-sm font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-2 ml-1">
          <UserCheck size={18} /> Active team
        </h2>
        <div className="overflow-hidden overflow-x-auto rounded-[56px] border border-slate-100 bg-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-50">
                <th className="p-6 md:p-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">Staff</th>
                <th className="p-6 md:p-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">Role</th>
                <th className="p-6 md:p-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">
                  Specialization
                </th>
                <th className="p-6 md:p-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">Reg. no.</th>
                <th className="p-6 md:p-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">Status</th>
              </tr>
            </thead>
            <tbody>
              {activeStaff.map((staff) => (
                <tr key={staff.id || staff.email} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td className="p-6 md:p-8 font-black text-slate-800 italic">{staff.name}</td>
                  <td className="p-6 md:p-8 text-xs font-bold text-slate-400 uppercase tracking-widest">{staff.role}</td>
                  <td className="p-6 md:p-8 text-xs font-bold text-slate-500">{staff.spec || staff.specialization || '—'}</td>
                  <td className="p-6 md:p-8 text-xs font-bold text-slate-500 font-mono">{staff.regNo || staff.registrationNumber || '—'}</td>
                  <td className="p-6 md:p-8">
                    <span className="rounded-full bg-emerald-50 px-4 py-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-600">
                      {staff.status || 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
