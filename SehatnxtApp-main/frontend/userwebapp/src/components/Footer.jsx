import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Linkedin, Instagram, Youtube, Smartphone } from 'lucide-react';
import logo from '../assets/public/Sehatnxtlogo.png';

const Footer = () => {
    const navigate = useNavigate();
    const appUrl = 'https://expo.dev/artifacts/eas/jm4rd4XgBMwRe1QWPbnYZz.apk';

    return (
        <footer className="bg-white border-t border-slate-100 py-16 px-6 w-full">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-10">

                {/* 1. LEFT SIDE: Big Logo */}
                <div className="flex justify-start">
                    <img
                        src={logo}
                        alt="SehatNxt Logo"
                        className="h-50 md:h-48 lg:h-42 w-auto object-contain transition-transform hover:scale-105"
                    />
                </div>

                {/* 2. RIGHT SIDE: Social Media Icons (Big & Circular) */}
                <div className="flex flex-row items-center gap-6">
                    <SocialButton
                        icon={<Linkedin size={28} />}
                        onClick={() => window.open('https://www.linkedin.com/company/sehatnxt01/', '_blank')}
                        color="hover:bg-blue-600 hover:text-white"
                    />
                    <SocialButton
                        icon={<Instagram size={28} />}
                        onClick={() => window.open('https://www.instagram.com/sehat.nxt/', '_blank')}
                        color="hover:bg-pink-600 hover:text-white"
                    />
                    <SocialButton
                        icon={<Youtube size={28} />}
                        onClick={() => window.open('https://www.youtube.com/@SehatNxt', '_blank')}
                        color="hover:bg-red-600 hover:text-white"
                    />
                </div>
            </div>

            <div className="max-w-7xl mx-auto mt-10 w-full rounded-3xl border border-slate-100 bg-slate-50 px-5 py-5 md:px-7">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3">
                        <img
                            src={logo}
                            alt="Sehat Nxt app logo"
                            className="h-10 w-10 rounded-lg object-contain bg-white p-1 shadow-sm"
                        />
                        <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">Download the App</h3>
                        <p className="text-xs font-medium text-slate-500 mt-1">Get faster booking and queue tracking on mobile.</p>
                        </div>
                    </div>
                    <a
                        href={appUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-7 py-3 text-sm font-black uppercase tracking-wide text-white shadow-sm transition-transform duration-200 hover:scale-[1.03] hover:bg-slate-800"
                    >
                        <Smartphone size={16} />
                        DOWNLOAD APP NOW
                    </a>
                </div>
            </div>

            {/* 3. NAVIGATION LINKS & COPYRIGHT (Centered Below) */}
            <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-slate-50 flex flex-col items-center gap-6">
                <nav className="flex flex-wrap flex-row items-center justify-center gap-x-6 gap-y-3 text-[16px] font-bold text-slate-500">
                    <button type="button" onClick={() => navigate('/terms')} className="hover:text-slate-900 transition-colors">Terms of Service</button>
                    <div className="hidden sm:block w-1.5 h-1.5 rounded-full bg-slate-300" aria-hidden />
                    <button type="button" onClick={() => navigate('/help')} className="hover:text-slate-900 transition-colors">Help &amp; Support</button>
                    <div className="hidden sm:block w-1.5 h-1.5 rounded-full bg-slate-300" aria-hidden />
                    <button type="button" onClick={() => navigate('/privacy')} className="hover:text-slate-900 transition-colors">Privacy Policy</button>
                </nav>
                <div className="text-center text-[14px] font-medium text-slate-400">
                    <p>© 2026 SehatNxt. All rights reserved.</p>
                </div>
            </div>
        </footer>
    );
};

// Helper component
const SocialButton = ({ icon, onClick, color }) => (
    <button
        onClick={onClick}
        className={`w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 transition-all duration-300 ${color}`}
    >
        {icon}
    </button>
);

export default Footer;