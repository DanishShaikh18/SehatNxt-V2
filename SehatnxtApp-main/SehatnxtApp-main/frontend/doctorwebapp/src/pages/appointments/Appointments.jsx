import AppointmentList from '@/components/dashboard/AppointmentList';

export default function Appointments() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Appointments</h1>
        <p className="text-base text-slate-500">Manage your schedule and upcoming visits</p>
      </header>
      <AppointmentList />
    </div>
  );
}
