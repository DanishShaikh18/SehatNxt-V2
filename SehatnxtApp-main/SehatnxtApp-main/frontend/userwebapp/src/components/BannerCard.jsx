import React from 'react';

const BannerCard = ({
  title,
  btnText,
  bgColor = "bg-[#F3E8FF]",
  btnColor = "bg-[#3B82F6]",
  img,
  onPress,
  showLiveTrackingBadge = false
}) => {
  return (
    <button
      onClick={onPress}
      className={`${bgColor} w-[94%] md:w-full max-w-4xl rounded-[32px] px-6 pt-8 pb-6 md:px-10 md:pt-10 md:pb-7 text-left relative overflow-hidden transition-all hover:scale-[1.01] self-center mx-auto block`}
      style={{ minHeight: '220px', boxShadow: '0px 4px 12px rgba(0,0,0,0.05)' }}
    >
      <div className="flex flex-row items-end justify-between w-full h-full relative">

        {/* Text Container */}
        <div className="w-[60%] md:w-[58%] flex flex-col justify-center z-20">
          <h2 className="text-black text-[20px] sm:text-[30px] md:text-[40px] font-extrabold mb-3 leading-[1.15] whitespace-pre-line tracking-tight">
            {title}
          </h2>

          <div className={`${btnColor} px-6 py-3 rounded-2xl shadow-sm transition hover:scale-[1.03] cursor-pointer inline-flex w-max mb-4`}>
            <span className="text-white text-base font-bold text-center">{btnText}</span>
          </div>

          {/* Badge */}
          {showLiveTrackingBadge && (
            <div className="flex items-center px-2 py-1 rounded-xl bg-[#DCFCE7] w-max">
              <div className="w-2 h-2 bg-[#16A34A] rounded-full mr-2 animate-pulse" />
              <span className="text-[10px] font-bold text-[#166534] tracking-widest leading-none uppercase">
                LIVE TRACKING
              </span>
            </div>
          )}
        </div>

        {/* Right cutout image, bottom-anchored */}
        <div className="absolute right-[-18px] bottom-0 z-10 flex items-end justify-end md:right-0 md:h-full md:w-[42%]">
          <img
            src={img}
            alt="Banner Graphic"
            className="h-[160px] w-auto max-w-[248px] object-contain object-bottom drop-shadow-lg md:h-[180px] md:max-w-none"
          />
        </div>
      </div>
    </button>
  );
};

export default BannerCard;