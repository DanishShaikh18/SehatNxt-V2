"use client";
import React, { useState } from 'react';
import { Clock, Copy, Calendar } from 'lucide-react';

export default function WorkingSchedule() {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    
    // Initial state for schedule logic [cite: 128-134]
    const [schedule, setSchedule] = useState(
        days.reduce((acc, day) => ({
            ...acc,
            [day]: { active: true, start: "09:00 AM", end: "05:00 PM" }
        }), {})
    );

    const updateTime = (day, field, value) => {
        setSchedule(prev => ({
            ...prev,
            [day]: { ...prev[day], [field]: value }
        }));
    };

    // 🔹 "Copy to days" Logic [cite: 147-149]
    const copyToAll = (sourceDay) => {
        const sourceSchedule = schedule[sourceDay];
        const newSchedule = { ...schedule };
        days.forEach(day => {
            if (day !== sourceDay) {
                newSchedule[day] = { ...sourceSchedule };
            }
        });
        setSchedule(newSchedule);
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-700">
            <div className="space-y-4">
                <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em] ml-2">
                    Working Schedule
                </h3>
                
                {/* 🔹 WORKING DAYS TOGGLE [cite: 128] */}
                <div className="flex flex-wrap gap-2 p-2 bg-white rounded-3xl border border-slate-100 shadow-sm">
                    {days.map(day => (
                        <button
                            key={day}
                            type="button"
                            onClick={() => updateTime(day, 'active', !schedule[day].active)}
                            className={`px-5 py-3 rounded-2xl text-[10px] font-black uppercase transition-all ${
                                schedule[day].active 
                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' 
                                : 'bg-slate-50 text-slate-300'
                            }`}
                        >
                            {day.slice(0, 3)}
                        </button>
                    ))}
                </div>
            </div>

            {/* 🔹 DAILY TIME SLOTS [cite: 135-145] */}
            <div className="space-y-4">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">
                    Daily Schedule
                </h3>
                
                {days.filter(day => schedule[day].active).map(day => (
                    <div key={day} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm group hover:border-blue-100 transition-all">
                        <div className="flex justify-between items-center mb-6 px-2">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500">
                                    <Clock size={16} />
                                </div>
                                <span className="font-black text-slate-800 italic">{day}</span>
                            </div>
                            <button 
                                type="button"
                                onClick={() => copyToAll(day)}
                                className="flex items-center gap-2 text-[10px] font-black text-blue-500 uppercase tracking-widest hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors"
                            >
                                <Copy size={12} /> Copy to days
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <TimeInput 
                                label="Day Start" 
                                value={schedule[day].start} 
                                onChange={(val) => updateTime(day, 'start', val)} 
                            />
                            <TimeInput 
                                label="Day End" 
                                value={schedule[day].end} 
                                onChange={(val) => updateTime(day, 'end', val)} 
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

const TimeInput = ({ label, value, onChange }) => (
    <div className="space-y-1.5">
        <label className="text-[9px] font-black text-slate-300 uppercase tracking-widest ml-4">
            {label}
        </label>
        <input 
            type="text" 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-slate-50 border-none rounded-2xl p-4 font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-100 transition-all text-sm"
        />
    </div>
);