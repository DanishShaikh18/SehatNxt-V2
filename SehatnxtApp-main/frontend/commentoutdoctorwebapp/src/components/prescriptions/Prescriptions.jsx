"use client";
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileText, Sparkles, Clock, ShieldCheck, Lock } from 'lucide-react';
import SignatureUploadModal from './SignatureUploadModal';

export default function Prescriptions() {
    const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);

    return (
        <div className="p-8 space-y-8 animate-in fade-in duration-700">
            {/* 🔹 PAGE HEADER */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 italic tracking-tight">Prescriptions</h1>
                    <p className="text-slate-400 font-bold text-sm uppercase tracking-widest mt-1">
                        Digitize patient advice & clinic branding [cite: 9, 333]
                    </p>
                </div>
                <Button 
                    variant="outline" 
                    className="rounded-2xl border-slate-200 font-bold text-slate-500 hover:bg-slate-50"
                    onClick={() => setIsSignatureModalOpen(true)}
                >
                    <ShieldCheck size={16} className="mr-2" /> Verify Identity
                </Button>
            </div>

            {/* 🔹 COMING SOON HERO SECTION */}
            <div className="bg-white rounded-[48px] border border-slate-100 p-16 lg:p-24 flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden">
                {/* Decorative background pulse */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-50 rounded-full blur-[100px] opacity-50" />
                
                <div className="relative z-10">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-blue-600 rounded-[32px] flex items-center justify-center text-white mb-8 mx-auto shadow-xl shadow-blue-100 animate-bounce-slow">
                        <Sparkles size={40} />
                    </div>
                    
                    <h2 className="text-4xl font-black text-slate-900 mb-4 italic">Coming Soon</h2>
                    <p className="text-slate-500 font-medium max-w-md mx-auto leading-relaxed">
                        We are currently building the advanced medicine dosage engine and custom clinic branding logic. [cite: 333, 336]
                    </p>

                    <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
                        <FeatureTeaser icon={<FileText size={18} />} label="Clinic Branding" />
                        <FeatureTeaser icon={<Lock size={18} />} label="Digital Signatures" />
                        <FeatureTeaser icon={<Clock size={18} />} label="Dose Schedules" />
                    </div>

                    <div className="mt-12 inline-flex items-center gap-2 px-6 py-3 bg-blue-50 text-blue-600 rounded-2xl text-xs font-black uppercase tracking-[0.2em]">
                        <Clock size={16} /> Estimated Launch: 15-20 Days
                    </div>
                </div>
            </div>

            <SignatureUploadModal
                isOpen={isSignatureModalOpen}
                onClose={() => setIsSignatureModalOpen(false)}
            />
        </div>
    );
}

const FeatureTeaser = ({ icon, label }) => (
    <div className="bg-slate-50 px-4 py-4 rounded-2xl flex items-center gap-3 border border-slate-100">
        <div className="text-blue-500">{icon}</div>
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
    </div>
);