"use client";
import React, { useState } from 'react';
import { X, Coffee, Clock, AlertCircle, Calendar, Plus } from 'lucide-react';

export default function BreakModal({ isOpen, onClose }) {
  const [breakType, setBreakType] = useState('daily'); // 'daily' (lunch) or 'emergency' (2-day+)
  
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[40px] p-10 w-full max-w-xl relative shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        
        {/* 🔹 Close Button */}
        <button onClick={onClose} className="absolute top-8 right-8 text-slate-300 hover:text-slate-500">
          <X size={24} />
        </button>

        {/* 🔹 Header [cite: 79] */}
        <div className="mb-8">
          <div className="w-16 h-16 bg-amber-50 rounded-[28px] flex items-center justify-center text-amber-500 mb-4">
            <Coffee size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 italic">Create Break</h2>
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
            Clinic: <span className="text-slate-600">Kalyan Clinic</span> [cite: 81]
          </p>
        </div>

        <form className="space-y-6">
          {/* 🔹 Break Type Selection (Hierarchy logic) */}
          <div className="flex bg-slate-50 p-2 rounded-3xl">
            <button 
              type="button"
              onClick={() => setBreakType('daily')}
              className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${breakType === 'daily' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-400'}`}
            >
              Short Break (Lunch)
            </button>
            <button 
              type="button"
              onClick={() => setBreakType('emergency')}
              className={`flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${breakType === 'emergency' ? 'bg-white text-red-500 shadow-sm' : 'text-slate-400'}`}
            >
              Emergency / Leave
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 🔹 Break Date (Mandatory) [cite: 82-83] */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Break Date *</label>
              <div className="relative">
                <Calendar className="absolute left-4 top-4 text-slate-300" size={18} />
                <input type="date" required className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none font-bold text-slate-700" />
              </div>
            </div>

            {/* 🔹 Reason [cite: 91, 93] */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Reason</label>
              <select className="w-full px-4 py-4 bg-slate-50 rounded-2xl outline-none font-bold text-slate-700 appearance-none">
                <option>Lunch Break</option>
                <option>Emergency</option>
                <option>Personal Leave</option>
                <option>Meeting</option>
              </select>
            </div>
          </div>

          {/* 🔹 Break Slots (Time Range) [cite: 84-90] */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Start Time</label>
              <input type="time" className="w-full p-4 bg-slate-50 rounded-2xl outline-none font-bold text-slate-700" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">End Time</label>
              <input type="time" className="w-full p-4 bg-slate-50 rounded-2xl outline-none font-bold text-slate-700" />
            </div>
          </div>

          {/* 🔹 Emergency Logic: Patient Notification */}
          {breakType === 'emergency' && (
            <div className="bg-red-50 p-4 rounded-3xl flex items-start gap-3 border border-red-100">
              <AlertCircle className="text-red-500 shrink-0" size={20} />
              <p className="text-[10px] font-bold text-red-600 uppercase leading-relaxed">
                Note: Setting an emergency break will automatically grey out all appointments for the selected days. [cite: 94-96]
              </p>
            </div>
          )}

          <button className="w-full bg-slate-900 text-white py-6 rounded-[32px] font-black text-lg mt-4 shadow-xl active:scale-95 transition-transform">
            Create Break
          </button>
        </form>

        {/* 🔹 View Existing Breaks [cite: 87, 95] */}
        <div className="mt-8 pt-8 border-t border-slate-50 text-center">
            <button className="text-xs font-black text-slate-400 hover:text-blue-500 uppercase tracking-widest transition-colors">
                View Active Breaks for April 11th
            </button>
        </div>
      </div>
    </div>
  );
}