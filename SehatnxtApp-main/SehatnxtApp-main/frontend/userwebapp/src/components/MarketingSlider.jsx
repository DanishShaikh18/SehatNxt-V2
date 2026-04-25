import React, { useState, useEffect } from 'react';
import mk1Img from '../assets/public/mk1.png';
import mk2Img from '../assets/public/mk2.png';
import mk3Img from '../assets/public/mk3.png';

const MarketingSlider = () => {
    const slides = [mk1Img, mk2Img, mk3Img];
    const [active, setActive] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setActive((prev) => (prev + 1) % slides.length);
        }, 3500); 
        return () => clearInterval(timer);
    }, [slides.length]);

    return (
        <div className="mt-8 md:mt-10 mb-2 w-[94%] md:w-full max-w-[1000px] mx-auto relative">
            <div className="overflow-hidden rounded-[24px] md:rounded-[32px] shadow-[0px_4px_16px_rgba(0,0,0,0.06)] w-full relative bg-white">
                <div 
                    className="flex transition-transform duration-700 ease-in-out w-full items-stretch"
                    style={{ transform: `translateX(-${active * 100}%)` }}
                >
                    {slides.map((img, idx) => (
                        <div key={idx} className="w-full min-w-full flex-shrink-0 relative flex justify-center items-center">
                            {/* By using w-full h-auto, the rectangular banner natively dictates its exact natural height without any stretching! */}
                            <img src={img} alt={`Marketing Slide ${idx + 1}`} className="w-full h-auto object-cover block" />
                        </div>
                    ))}
                </div>
            </div>
            
            {/* Dots perfectly aligned beneath */}
            <div className="flex justify-center items-center gap-2 mt-4">
                {slides.map((_, idx) => (
                    <div 
                        key={idx} 
                        onClick={() => setActive(idx)}
                        className={`transition-all duration-300 rounded-full cursor-pointer ${active === idx ? 'w-5 h-1.5 bg-[#3B82F6]' : 'w-1.5 h-1.5 bg-slate-300 hover:bg-slate-400'}`} 
                    />
                ))}
            </div>
        </div>
    );
};

export default MarketingSlider;
