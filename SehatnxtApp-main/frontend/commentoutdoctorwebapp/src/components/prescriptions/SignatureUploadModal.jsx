"use client";
import React from 'react';
import { X, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SignatureUploadModal({ isOpen, onClose }) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-6">
            <div className="bg-white rounded-[40px] p-12 w-full max-w-md relative shadow-2xl animate-in zoom-in-95 duration-200">
                <button 
                    onClick={onClose} 
                    className="absolute top-8 right-8 text-slate-300 hover:text-slate-500 transition-colors"
                >
                    <X size={24} />
                </button>

                <div className="text-center">
                    <div className="w-20 h-20 bg-amber-50 rounded-[28px] flex items-center justify-center mx-auto mb-8 text-amber-500">
                        <Lock size={36} />
                    </div>
                    
                    <h2 className="text-2xl font-black text-slate-800 italic">Module Restricted</h2>
                    <p className="text-sm text-slate-400 font-medium mt-4 leading-relaxed">
                        To maintain security, signature and seal uploads are currently locked until the Prescription Engine is active. 
                    </p>
                </div>

                <div className="mt-10 p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <div className="flex items-center gap-4 text-slate-400">
                        <ShieldCheck size={20} />
                        <p className="text-[10px] font-black uppercase tracking-widest">
                            Verified Identity Setup Required
                        </p>
                    </div>
                </div>

                <Button
                    onClick={onClose}
                    className="w-full bg-slate-900 text-white py-6 rounded-2xl font-black text-lg mt-8 hover:bg-slate-800 transition-all active:scale-95"
                >
                    Back to Dashboard
                </Button>
            </div>
        </div>
    );
}