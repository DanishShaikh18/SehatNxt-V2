import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import doctorBanner from "../assets/public/sonal_mam_doctor.png";

const BannerSlider = () => {
    const [active, setActive] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        const timer = setInterval(() => {
            setActive((prev) => (prev === 0 ? 1 : 0));
        }, 6000); // 6 seconds per slide
        return () => clearInterval(timer);
    }, []);

    const slides = [
        {
            title: "In-Hospital\nConsultation",
            desc: "Expert care, right when you need it. Book your visit with top specialists today.",
            btnText: "Book Now",
            btnAction: () => navigate('/doctors'),
            bgColor: "bg-[#4F8CFF]",
            img: doctorBanner
        },
        {
            title: "Download\nSehatNxt App",
            desc: "Manage your health records, track live OPD, and order medicines on the go.",
            btnText: "Download Now",
            btnAction: () => window.open('#', '_blank'),
            bgColor: "bg-[#10B981]",
            img: doctorBanner // Replace with your app mockup image
        }
    ];

    return (
        <div className="w-full relative overflow-hidden rounded-[40px] shadow-xl" style={{ minHeight: '350px' }}>
            {slides.map((slide, index) => (
                <div
                    key={index}
                    className={`absolute inset-0 ${slide.bgColor} p-8 md:p-12 transition-opacity duration-700 ease-in-out flex flex-row items-center justify-between ${index === active ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
                >
                    <div className="w-[60%] md:w-[50%] z-10 text-white">
                        <h2 className="text-3xl md:text-5xl font-black mb-6 leading-[1.1] whitespace-pre-line">{slide.title}</h2>
                        <p className="text-white/90 text-lg md:text-xl mb-8 font-medium max-w-md">{slide.desc}</p>
                        <button
                            onClick={slide.btnAction}
                            className="bg-white text-slate-900 px-8 py-4 rounded-2xl font-black text-lg hover:scale-105 transition-transform"
                        >
                            {slide.btnText}
                        </button>
                    </div>
                    <div className="absolute right-0 bottom-0 h-full w-[40%] flex justify-end items-end pointer-events-none">
                        <img src={slide.img} alt="Banner" className="h-[90%] w-auto object-contain object-bottom" />
                    </div>
                </div>
            ))}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-20">
                {[0, 1].map((dot) => (
                    <div key={dot} className={`w-3 h-3 rounded-full transition-all ${active === dot ? 'bg-white w-8' : 'bg-white/50'}`} />
                ))}
            </div>
        </div>
    );
};

export default BannerSlider;