import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const ComingSoonTemplate = ({ title, subtitle, image, color }) => {
  const navigate = useNavigate();

  // Color logic for badge background
  const badgeBg = color === '#4F8CFF' ? 'bg-[#E8F1FF] text-[#4F8CFF]' : 'bg-[#E6F6F4] text-[#10B981]';

  return (
    <div className="min-h-screen bg-white flex flex-col items-center font-sans">
      <div className="w-full max-w-md min-h-screen flex flex-col relative px-6 py-8">
        {/* BACK BUTTON */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-12 h-12 rounded-2xl border border-slate-100 flex items-center justify-center hover:bg-slate-50 transition active:scale-90 shadow-sm"
        >
          <ArrowLeft size={24} className="text-slate-800" strokeWidth={2.5} />
        </button>

        {/* MAIN CONTENT */}
        <div className="flex-1 flex flex-col items-center justify-center space-y-8">
          
          {/* COMING SOON BADGE */}
          <div className={`${badgeBg} px-6 py-2 rounded-full font-black text-[12px] tracking-[0.1em] uppercase`}>
            Coming Soon
          </div>

          {/* IMAGE */}
          <div className="w-full flex items-center justify-center px-4">
            <img 
              src={image} 
              alt="Feature Illustration" 
              className="w-full h-auto max-h-[300px] object-contain"
            />
          </div>

          {/* TEXT */}
          <div className="text-center space-y-4">
            <h1 className="text-[28px] font-black text-[#1B2537] leading-tight tracking-tight px-2">
              {title}
            </h1>
            <p className="text-[15px] text-slate-500 font-semibold leading-relaxed px-4 opacity-90">
              {subtitle}
            </p>
          </div>
        </div>

        {/* BUTTONS */}
        <div className="space-y-4 w-full mt-auto pb-6 text-center">
          <button
            type="button"
            style={{ backgroundColor: color }}
            className="w-full py-5 text-white rounded-[1.5rem] font-black text-[16px] tracking-tight shadow-lg active:scale-[0.98] transition-all"
          >
            Notify Me When Live
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-slate-400 font-bold text-[14px] hover:text-slate-600 transition inline-block mt-4"
          >
            Back to Home
          </button>
        </div>

      </div>
    </div>
  );
};

export default ComingSoonTemplate;