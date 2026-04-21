import { X, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SignatureUploadModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-6 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-[40px] bg-white p-12 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-8 top-8 text-slate-300 transition-colors hover:text-slate-500"
        >
          <X size={24} />
        </button>

        <div className="text-center">
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-[28px] bg-amber-50 text-amber-500">
            <Lock size={36} />
          </div>

          <h2 className="text-2xl font-black italic text-slate-800">Module Restricted</h2>
          <p className="mt-4 text-sm font-medium leading-relaxed text-slate-400">
            Signature and seal uploads stay locked until the Prescription Engine is enabled for your clinic.
          </p>
        </div>

        <div className="mt-10 rounded-3xl border border-slate-100 bg-slate-50 p-6">
          <div className="flex items-center gap-4 text-slate-400">
            <ShieldCheck size={20} />
            <p className="text-[10px] font-black uppercase tracking-widest">Verified identity setup required</p>
          </div>
        </div>

        <Button
          onClick={onClose}
          className="mt-8 w-full rounded-2xl bg-slate-900 py-6 text-lg font-black text-white transition-all hover:bg-slate-800 active:scale-95"
        >
          Back to dashboard
        </Button>
      </div>
    </div>
  );
}
