import React, { useState } from 'react';
import { specialties } from '../constants/specialties'; 

const SpecialtyGrid = ({ selected = 'All', onSelect, nameFilter = '' }) => {
  const [showAll, setShowAll] = useState(false);
  const q = nameFilter.trim().toLowerCase();
  const pool = q
    ? specialties.filter((item) => item.name.toLowerCase().includes(q))
    : specialties;
  const displayedItems = showAll ? pool : pool.slice(0, 8);

  return (
    <div className="mb-8 mt-2 w-full">
      <div className="flex flex-row justify-between items-center mb-6 px-1 md:px-2">
        <h2 className="text-[19px] md:text-xl font-extrabold text-slate-800 tracking-tight leading-none">
          Most searched specialties
        </h2>
        <button 
          onClick={() => setShowAll(!showAll)} 
          className="text-[14px] md:text-[15px] font-bold text-[#3B82F6] hover:text-blue-700 transition-colors ml-2 whitespace-nowrap"
        >
          {showAll ? 'Show less' : 'See all'}
        </button>
      </div>

      {pool.length === 0 && q ? (
        <p className="text-center text-sm text-slate-500 py-6 px-2">
          {`No specialties match "${nameFilter.trim()}". Clear the search to see all.`}
        </p>
      ) : (
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8 gap-y-6 gap-x-2">
        {displayedItems.map((item, index) => (
          <button
            key={index}
            onClick={() => onSelect?.(selected === item.name ? 'All' : item.name)}
            className="flex flex-col items-center group w-full"
          >
            <div 
              className={`w-[72px] h-[72px] md:w-[84px] md:h-[84px] bg-white rounded-full flex items-center justify-center transition-all duration-300 shadow-[0px_2px_8px_rgba(0,0,0,0.04)] border border-slate-100 ${
                selected === item.name 
                  ? 'scale-105 border-[#3B82F6] shadow-md ring-2 ring-blue-100' 
                  : 'group-hover:scale-105 group-hover:shadow-md'
              }`}
            >
              <img 
                src={item.icon} 
                alt={item.name} 
                className="w-10 h-10 md:w-12 md:h-12 object-contain" 
              />
            </div>
            <span 
              className={`mt-2.5 text-[10px] md:text-[12px] font-semibold text-center leading-tight tracking-[0.2px] px-0.5 ${
                selected === item.name ? 'text-[#3B82F6] font-bold' : 'text-[#475569]'
              }`}
            >
              {item.name}
            </span>
          </button>
        ))}
      </div>
      )}
    </div>
  );
};

export default SpecialtyGrid;