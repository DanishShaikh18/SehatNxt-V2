import React from 'react';
import { User, ChevronRight } from 'lucide-react';

const DoctorHomeCard = ({ doctor, onPress, showLiveQueueHint = false }) => {
  const clinicName = doctor.clinic?.name ?? 'Clinic';
  
  return (
    <button
      type="button"
      onClick={onPress}
      className="w-full text-left bg-white rounded-[20px] border border-slate-200 p-4 shadow-[0px_2px_4px_rgba(0,0,0,0.02)] hover:border-[#3B82F6]/30 hover:shadow-md transition-all active:scale-[0.98] duration-200"
    >
      <div className="flex flex-row items-start justify-between">
        
        <div className="flex flex-row items-start flex-1 overflow-hidden pr-2">
          {/* Avatar */}
          <div className="w-[52px] h-[52px] rounded-full bg-[#E0E7FF] flex items-center justify-center mr-4 shrink-0">
            <User size={28} className="text-[#3B82F6]" fill="currentColor" />
          </div>
          
          {/* Info */}
          <div className="flex-1 overflow-hidden">
            <h3 className="text-[16px] md:text-[17px] font-bold text-slate-900 truncate">
              {doctor.full_name}
            </h3>
            <p className="text-[13px] md:text-[14px] font-bold text-[#3B82F6] mt-0.5 truncate">
              {doctor.specialization}
            </p>
            
            {doctor.qualification && (
              <p className="text-[13px] text-slate-500 mt-1 font-medium truncate">
                {doctor.qualification}
              </p>
            )}
            
            <p className="text-[13px] text-slate-500 mt-0.5 truncate">
              {doctor.experience_years} yrs experience &middot; {clinicName}
            </p>
            
            {showLiveQueueHint && (
              <div className="flex flex-row items-center mt-2.5 self-start px-2.5 py-1 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] w-max">
                <div className="w-1.5 h-1.5 rounded-full bg-[#059669] mr-1.5" />
                <span className="text-[11px] font-bold text-[#065F46]">
                  Live queue &middot; your visit
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Chevron */}
        <div className="flex shrink-0 mt-3">
            <ChevronRight size={22} className="text-slate-400" />
        </div>
      </div>
    </button>
  );
};

export default DoctorHomeCard;
