"use client";
import React, { useState } from 'react';
import { 
    UserCheck, UserX, ShieldCheck, Users, 
    Stethoscope, UserCircle, Search, Trash2 
} from 'lucide-react';

export default function StaffManagement() {
    const [activeTab, setActiveTab] = useState('pending');

    // Mock data for UI development [cite: 254-258]
    const pendingStaff = [
        { id: 1, name: "Dr. Akash Chahar", role: "Joining Doctor", spec: "General Medicine", date: "Apr 10, 2026" },
        { id: 2, name: "Ramu Singh", role: "Receptionist", spec: "Front Desk", date: "Apr 09, 2026" }
    ];

    const activeStaff = [
        { id: 3, name: "Dr. Banku", role: "Joining Doctor", spec: "Cardiologist", status: "Active" },
        { id: 4, name: "Kapil Kumar", role: "Receptionist", spec: "Front Desk", status: "Active" }
    ];

    return (
        <div className="p-8 space-y-8 bg-[#f8fafc] min-h-screen">
            {/* 🔹 HEADER SECTION */}
            <header className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 italic">Staff Management</h1>
                    <p className="text-slate-400 font-bold text-sm uppercase tracking-widest mt-1">Review and approve clinic personnel [cite: 16]</p>
                </div>
                <div className="flex bg-white p-1.5 rounded-2xl shadow-sm border border-slate-100">
                    <TabButton active={activeTab === 'pending'} onClick={() => setActiveTab('pending')} label="Pending" count={pendingStaff.length} />
                    <TabButton active={activeTab === 'active'} onClick={() => setActiveTab('active')} label="Active Team" />
                </div>
            </header>

            {/* 🔹 SEARCH & FILTERS */}
            <div className="bg-white p-2 rounded-3xl shadow-sm border border-slate-50 flex items-center max-w-md">
                <Search size={20} className="text-slate-300 ml-4" />
                <input 
                    className="flex-1 py-4 px-4 outline-none text-slate-700 font-bold placeholder:text-slate-300 text-sm" 
                    placeholder="Search by name or role..." 
                />
            </div>

            {/* 🔹 STAFF GRID [cite: 252-253] */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(activeTab === 'pending' ? pendingStaff : activeStaff).map((staff) => (
                    <div key={staff.id} className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm group hover:border-blue-200 transition-all">
                        <div className="flex justify-between items-start">
                            <div className="flex gap-6">
                                <div className={`w-16 h-16 rounded-[24px] flex items-center justify-center ${staff.role.includes('Doctor') ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'}`}>
                                    {staff.role.includes('Doctor') ? <Stethoscope size={28} /> : <UserCircle size={28} />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-black text-slate-800">{staff.name}</h3>
                                        {activeTab === 'active' && <ShieldCheck size={16} className="text-green-500" />}
                                    </div>
                                    <p className="text-xs font-black text-blue-500 uppercase tracking-widest mt-1">{staff.role}</p>
                                    <p className="text-xs text-slate-400 font-bold mt-1 italic">{staff.spec}</p>
                                </div>
                            </div>

                            {activeTab === 'pending' ? (
                                <div className="flex flex-col gap-2">
                                    <button className="p-3 bg-green-500 text-white rounded-2xl shadow-lg shadow-green-100 hover:scale-105 transition-all">
                                        <UserCheck size={20} />
                                    </button>
                                    <button className="p-3 bg-red-50 text-red-400 rounded-2xl hover:bg-red-500 hover:text-white transition-all">
                                        <UserX size={20} />
                                    </button>
                                </div>
                            ) : (
                                <button className="p-4 text-slate-200 hover:text-red-500 transition-colors">
                                    <Trash2 size={20} />
                                </button>
                            )}
                        </div>
                        
                        <div className="mt-8 pt-6 border-t border-slate-50 flex justify-between items-center">
                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
                                {activeTab === 'pending' ? `Requested: ${staff.date}` : `Status: ${staff.status}`}
                            </p>
                            <button className="text-xs font-black text-slate-400 hover:text-blue-500 transition-colors">
                                View Profile
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Internal Tab Component
const TabButton = ({ active, onClick, label, count }) => (
    <button 
        onClick={onClick}
        className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${active ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}
    >
        {label}
        {count && <span className={`px-2 py-0.5 rounded-md text-[10px] ${active ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-400'}`}>{count}</span>}
    </button>
);