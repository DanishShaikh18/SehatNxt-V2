import React from 'react'
import { MOCK_DATA } from '@/lib/mockData'
import StatCard from './StatCard'
import AppointmentList from './AppointmentList'
import PatientList from './PatientList'
import RecentActivity from './RecentActivity'

export default function Dashboard() {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500">Welcome back! Here's what's happening today.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {MOCK_DATA.dashboardStats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Appointments Section */}
        <div className="lg:col-span-2">
          <AppointmentList />
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-1">
          <RecentActivity />
        </div>
      </div>

      {/* Patients Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PatientList />
        {/* Add more dashboard widgets here */}
      </div>
    </div>
  )
}
