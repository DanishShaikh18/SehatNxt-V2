import { cn } from '@/lib/utils';

const styles = {
  pending: 'bg-amber-50 text-amber-900 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  rejected: 'bg-red-50 text-red-900 border-red-200',
};

export default function StatusBadge({ status = 'pending', className }) {
  const s = String(status).toLowerCase();
  const label = s === 'pending' ? 'Pending' : s === 'approved' ? 'Approved' : s === 'rejected' ? 'Rejected' : status;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider',
        styles[s] || styles.pending,
        className
      )}
    >
      {label}
    </span>
  );
}
