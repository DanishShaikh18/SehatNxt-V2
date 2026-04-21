"use client";
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
    LayoutDashboard,
    CalendarCheck,
    Users,
    Clock,
    BarChart3,
    Settings,
    LogOut,
    FileText,
    Wallet,
    Download,
    ShieldCheck, // Added for Staff Management
    UserPlus     // Added for Add Patient
} from 'lucide-react';

// Icon Map updated with hierarchy-specific icons
const IconMap = {
    LayoutDashboard,
    CalendarCheck,
    Users,
    Clock,
    BarChart3,
    Settings,
    FileText,
    Wallet,
    Download,
    ShieldCheck,
    UserPlus
};

export default function Sidebar({ className, onLinkClick }) {
    const location = useLocation();
    const navigate = useNavigate();
    
    // Get user role from localStorage [cite: 153-155]
    const userRole = localStorage.getItem('user_role');

    // Hierarchy-Based Menu Items [cite: 97, 291-294]
    const getRoleBasedMenuItems = () => {
        if (userRole === 'owner') {
            // Level 1: Main Doctor (Clinic Creator) - Full Authority [cite: 11, 292]
            return [
                { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
                { label: "Staff Management", href: "/staff", icon: "ShieldCheck" }, // [cite: 19]
                { label: "My Queue", href: "/queue", icon: "Clock" },
                { label: "Appointments", href: "/appointments", icon: "CalendarCheck" },
                { label: "Prescriptions", href: "/prescriptions", icon: "FileText" },
                { label: "Patients", href: "/patients", icon: "Users" },
                { label: "Earnings", href: "/earnings", icon: "Wallet" }, // [cite: 299]
                { label: "Settings", href: "/settings", icon: "Settings" }
            ];
        } else if (userRole === 'doctor') {
            // Level 2: Joining Doctor - Specialized View [cite: 12, 293]
            return [
                { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
                { label: "My Queue", href: "/queue", icon: "Clock" }, // [cite: 22]
                { label: "Appointments", href: "/appointments", icon: "CalendarCheck" },
                { label: "Prescriptions", href: "/prescriptions", icon: "FileText" }, // [cite: 23]
                { label: "Patients", href: "/patients", icon: "Users" },
                { label: "Profile", href: "/profile", icon: "Settings" }
            ];
        } else if (userRole === 'receptionist') {
            // Level 3: Receptionist - Operational View [cite: 13, 294]
            return [
                { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
                { label: "Queue Management", href: "/queue-control", icon: "Users" }, // [cite: 26]
                { label: "Add Walk-in", href: "/patients/add", icon: "UserPlus" }, // [cite: 27]
                { label: "Appointments", href: "/appointments", icon: "CalendarCheck" },
                { label: "Patients", href: "/patients", icon: "Users" },
                { label: "Settings", href: "/settings", icon: "Settings" }
            ];
        }
        return [];
    };

    const filteredMenuItems = getRoleBasedMenuItems();

    const handleLogout = () => {
        localStorage.clear(); // Complete cleanup
        navigate('/login');
    };

    return (
        <aside className={cn("flex flex-col h-full bg-white border-r border-slate-100", className)}>
            {/* 🔹 Logo Section  */}
            <div className="h-20 flex items-center px-6 border-b border-slate-50 shrink-0">
                <div className="flex flex-col">
                    <span className="text-xl font-black text-slate-800 italic tracking-tighter">
                        Sehat <span className="text-blue-600">Nxt+</span>
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest -mt-1">
                        Clinic Panel
                    </span>
                </div>
            </div>

            {/* 🔹 Role-Specific Navigation [cite: 291-294] */}
            <nav className="flex-1 py-6 px-4 space-y-1.5 overflow-y-auto custom-scrollbar">
                {filteredMenuItems.map((item) => {
                    const Icon = IconMap[item.icon] || LayoutDashboard;
                    const isActive = location.pathname === item.href;

                    return (
                        <Link
                            key={item.href}
                            to={item.href}
                            onClick={onLinkClick}
                            className={cn(
                                "flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all group",
                                isActive
                                    ? "bg-blue-600 text-white shadow-lg shadow-blue-100"
                                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            )}
                        >
                            <Icon size={18} className={cn("transition-colors", isActive ? "text-white" : "text-slate-300 group-hover:text-slate-500")} />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {/* 🔹 Footer Actions */}
            <div className="p-6 border-t border-slate-50">
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-black text-red-500 hover:bg-red-50 w-full transition-all group"
                >
                    <LogOut size={18} className="text-red-400 group-hover:text-red-600" />
                    Logout
                </button>
            </div>
        </aside>
    );
}