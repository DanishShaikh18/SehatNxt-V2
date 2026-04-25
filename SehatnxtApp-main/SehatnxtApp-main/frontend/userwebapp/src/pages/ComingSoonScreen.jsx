import React from 'react';
import { useLocation } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';

const ComingSoonScreen = () => {
  const location = useLocation();
  const state = location.state || {};
  const heading =
    typeof state.title === 'string' && state.title.trim()
      ? state.title.trim()
      : 'Coming Soon';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header />
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-24 h-24 bg-blue-100 text-blue-500 rounded-full flex items-center justify-center mb-6 shadow-sm">
          <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-3xl font-black text-slate-800 tracking-tight mb-3">{heading}</h1>
        <p className="text-slate-500 max-w-md mx-auto text-[15px] font-medium leading-relaxed">
          We&apos;re working hard to bring this to you. Stay tuned for updates.
        </p>
      </main>
      <Footer />
    </div>
  );
};

export default ComingSoonScreen;
