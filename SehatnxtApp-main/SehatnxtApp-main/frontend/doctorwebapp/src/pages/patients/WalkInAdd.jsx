import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import AddPatientModal from '@/components/patients/AddPatientModal';

export default function WalkInAdd() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const doctorId = searchParams.get('doctorId') || undefined;

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="space-y-4">
        <Link
          to="/dashboard/patients"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563eb] transition-colors hover:text-blue-700"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" />
          Back to patients
        </Link>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2563eb] px-3 py-1 text-xs font-medium text-white">
              Walk-in intake
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Add Walk-in</h1>
          <p className="max-w-xl text-base font-medium text-slate-500">
            Register a walk-in patient and assign them to a doctor&apos;s live queue.
          </p>
        </div>
      </header>

      <AddPatientModal
        variant="inline"
        isOpen
        initialDoctorId={doctorId}
        onClose={() => navigate('/dashboard/patients')}
      />

    </div>
  );
}
