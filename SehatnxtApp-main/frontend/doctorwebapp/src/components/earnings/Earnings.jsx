import { IndianRupee, TrendingUp, Zap } from 'lucide-react';

const ROWS = [
  { label: 'Today', value: '2,400', suffix: 'INR', trend: '+8%' },
  { label: 'This Week', value: '18,200', suffix: 'INR', trend: '+4%' },
  { label: 'This Month', value: '64,900', suffix: 'INR', trend: '+11%' },
];

export default function Earnings() {
  return (
    <div className="space-y-10 bg-[#F9FAFB] p-8 font-jakarta md:p-12">
      <header className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-emerald-500 px-4 py-1.5 text-[9px] font-[900] uppercase tracking-[0.35em] text-white shadow-[0_30px_90px_-20px_rgba(16,185,129,0.35)]">
              Revenue Core
            </span>
            <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
              <Zap className="h-3.5 w-3.5 fill-blue-600 text-blue-600" />
              Live settlement view
            </span>
          </div>
          <h1 className="text-5xl font-[900] italic tracking-tighter text-slate-950 md:text-6xl">
            Earnings <span className="text-blue-600">Pulse.</span>
          </h1>
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">
            Liquidity intelligence • mock settlement stream
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {ROWS.map((row) => (
          <div
            key={row.label}
            className="rounded-[48px] border border-slate-100 bg-white p-10 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)] transition-all hover:border-blue-500/20"
          >
            <div className="mb-6 inline-flex rounded-2xl bg-blue-50 p-4 text-blue-600">
              <IndianRupee className="h-6 w-6" />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">{row.label}</p>
            <div className="mt-3 flex items-end gap-3">
              <p className="text-6xl font-[900] italic tracking-tighter text-slate-950">₹{row.value}</p>
              <span className="mb-2 flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-emerald-600">
                <TrendingUp className="h-3 w-3" />
                {row.trend}
              </span>
            </div>
            <p className="mt-2 text-xs font-bold uppercase tracking-widest text-slate-400">{row.suffix} gross</p>
          </div>
        ))}
      </div>
    </div>
  );
}
