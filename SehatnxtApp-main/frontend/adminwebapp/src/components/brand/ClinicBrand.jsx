import logo from '../../assets/public/Sehatnxtlogo.png';

/**
 * Same visual as doctorwebapp ClinicBrand; subtitle tailored for admin.
 */
export default function ClinicBrand({ className = '', align = 'center', subtitle = 'Sehat Simplified!' }) {
  const isStart = align === 'start';
  return (
    <div className={`flex flex-col gap-2 ${isStart ? 'items-start' : 'items-center'} ${className}`}>
      <img
        src={logo}
        alt="Sehat Nxt+"
        className={`h-12 w-auto max-w-[240px] object-contain md:h-14 ${isStart ? 'object-left' : 'object-center'}`}
      />
      <p className={`text-sm font-semibold text-emerald-600 ${isStart ? 'text-left' : 'text-center'}`}>{subtitle}</p>
    </div>
  );
}
