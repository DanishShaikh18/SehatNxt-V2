import React, { useState, useEffect, useRef } from 'react';

// Using placeholders instead of APP_ASSETS since images aren't copied yet
const marketingData = [
  { id: '1', image: 'https://placehold.co/800x400/EAF1FF/4F8CFF?text=Health+Banner+1' },
  { id: '2', image: 'https://placehold.co/800x400/FFF1F2/E11D48?text=Health+Banner+2' },
  { id: '3', image: 'https://placehold.co/800x400/F0FDF4/16A34A?text=Health+Banner+3' }
];

const AUTOPLAY_TIME = 5000;

const MarketingSlider = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % marketingData.length);
    }, AUTOPLAY_TIME);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      // scroll to the selected slide
      const scrollWidth = scrollRef.current.clientWidth;
      scrollRef.current.scrollTo({
        left: currentIndex * scrollWidth,
        behavior: 'smooth'
      });
    }
  }, [currentIndex]);

  const handleScroll = (e) => {
    if (!scrollRef.current) return;
    const scrollPosition = e.target.scrollLeft;
    const cardWidth = scrollRef.current.clientWidth;
    const newIndex = Math.round(scrollPosition / cardWidth);
    if (newIndex !== currentIndex) {
      setCurrentIndex(newIndex);
    }
  };

  return (
    <div className="mt-4 flex flex-col items-center w-full relative overflow-hidden">
      {/* Scrollable Container */}
      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar w-full px-4"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {marketingData.map((item) => (
          <div 
            key={item.id} 
            className="flex-shrink-0 w-full snap-center px-1"
          >
            <div className="w-full h-[180px] rounded-3xl bg-white shadow-sm border border-slate-100 overflow-hidden">
              <img 
                src={item.image} 
                alt="Marketing Banner" 
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Dots */}
      <div className="flex flex-row justify-center items-center mt-3 h-4">
        {marketingData.map((_, index) => (
          <div
            key={index}
            className={`h-1.5 rounded-full mx-1 transition-all duration-300 ${
              currentIndex === index ? 'w-5 bg-blue-500' : 'w-1.5 bg-slate-300'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default MarketingSlider;
