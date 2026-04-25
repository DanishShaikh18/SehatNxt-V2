import React from 'react';

const ServiceCard = ({ title, subtitle, image, onPress }) => {
  return (
    <button
      onClick={onPress}
      className="bg-[#F4F6FB] hover:bg-[#E2E8F0] transition rounded-[24px] md:rounded-[32px] py-6 md:py-10 px-3 flex flex-col items-center justify-center w-full h-full active:scale-[0.98]"
      style={{ minHeight: '160px' }}
    >
      <img
        src={image}
        alt={title}
        className="w-[85px] h-[85px] md:w-[130px] md:h-[130px] mb-3 md:mb-5 object-contain drop-shadow-sm"
      />

      <h3 className="text-[17px] md:text-[22px] font-extrabold text-[#1E293B] leading-snug">
        {title}
      </h3>

      {subtitle && (
        <p className="text-[13px] md:text-[16px] font-medium text-[#64748B] mt-1 leading-tight">
          {subtitle}
        </p>
      )}
    </button>
  );
};

export default ServiceCard;
