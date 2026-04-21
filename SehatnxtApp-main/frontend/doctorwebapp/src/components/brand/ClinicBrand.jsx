import logo from '../../../assets/public/Sehatnxtlogo.png';

/**
 * Logo + tagline (matches Clinic Login). Use align="start" for left-aligned headers (e.g. Register).
 */
export default function ClinicBrand({ className = '', align = 'center' }) {
  const isStart = align === 'start';
  return (
    <div
      className={`flex flex-col gap-2 ${isStart ? 'items-start' : 'items-center'} ${className}`}
    >
      <img
        src={logo}
        alt="Sehat Nxt+"
        className={`h-12 w-auto max-w-[240px] object-contain md:h-14 ${isStart ? 'object-left' : 'object-center'}`}
      />
      <p
        className={`text-sm font-semibold text-emerald-600 ${isStart ? 'text-left' : 'text-center'}`}
      >
        Sehat Simplified!
      </p>
    </div>
  );
}
