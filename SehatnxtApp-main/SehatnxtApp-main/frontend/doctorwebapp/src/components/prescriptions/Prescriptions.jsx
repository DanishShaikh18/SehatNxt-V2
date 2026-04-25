import { useState } from 'react';
import { FileText, Sparkles, Clock, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SignatureUploadModal from './SignatureUploadModal';

export default function Prescriptions() {
  const [signatureOpen, setSignatureOpen] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black italic tracking-tight text-slate-800">Prescriptions</h1>
          <p className="mt-1 text-sm font-bold uppercase tracking-widest text-slate-400">
            Digitize patient advice and clinic branding
          </p>
        </div>
        <Button
          variant="outline"
          className="rounded-2xl border-slate-200 font-bold text-slate-500 hover:bg-slate-50"
          onClick={() => setSignatureOpen(true)}
        >
          <Lock size={16} className="mr-2" /> Verify identity
        </Button>
      </div>

      <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-[48px] border border-slate-100 bg-white p-16 text-center shadow-sm lg:p-24">
        <div className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-50 opacity-50 blur-[100px]" />

        <div className="relative z-10">
          <div className="animate-bounce-slow mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-[32px] bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-xl shadow-blue-100">
            <Sparkles size={40} />
          </div>

          <h2 className="mb-4 text-4xl font-black italic text-slate-900">Coming soon</h2>
          <p className="mx-auto max-w-md font-medium leading-relaxed text-slate-500">
            Advanced dosage logic and clinic-branded prescriptions are in development.
          </p>

          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
            <FeatureTeaser icon={<FileText size={18} />} label="Clinic branding" />
            <FeatureTeaser icon={<Lock size={18} />} label="Digital signatures" />
            <FeatureTeaser icon={<Clock size={18} />} label="Dose schedules" />
          </div>

          <div className="mt-12 inline-flex items-center gap-2 rounded-2xl bg-blue-50 px-6 py-3 text-xs font-black uppercase tracking-[0.2em] text-blue-600">
            <Clock size={16} /> Estimated launch: 15–20 days
          </div>
        </div>
      </div>

      <SignatureUploadModal isOpen={signatureOpen} onClose={() => setSignatureOpen(false)} />
    </div>
  );
}

function FeatureTeaser({ icon, label }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
      <div className="text-blue-500">{icon}</div>
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</span>
    </div>
  );
}
