import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import DashboardLayout from './components/layout/DashboardLayout'
import Login from './pages/auth/Login'
import Dashboard from './components/dashboard/Dashboard'
import ReceptionistDashboard from './components/dashboard/ReceptionistDashboard'
import DoctorDashboard from './components/dashboard/DoctorDashboard'
import Patients from './components/patients/Patients'
import Appointments from './components/dashboard/AppointmentList'
import Prescriptions from './components/prescriptions/Prescriptions'
import Reviews from './components/reviews/Reviews'
import Earnings from './components/earnings/Earnings'
import DataExport from './components/export/DataExport'
import Profile from './components/profile/Profile'
import Settings from './components/settings/Settings'

function App() {
  const [userRole, setUserRole] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    // Check if user is logged in
    const role = localStorage.getItem('user_role')
    const userData = localStorage.getItem('user_data')
    
    if (role && userData) {
      setUserRole(role)
      setIsAuthenticated(true)
    }
  }, [])

  const getDashboardComponent = () => {
    if (userRole === 'receptionist') {
      return <ReceptionistDashboard />
    } else if (userRole === 'doctor') {
      return <DoctorDashboard />
    }
    return <Dashboard />
  }

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          {/* Login/Register Page */}
          <Route 
            path="/login" 
            element={!isAuthenticated ? <Login /> : <Navigate to="/" replace />} 
          />
          
          {/* Main Dashboard Routes */}
          <Route path="/" element={isAuthenticated ? <DashboardLayout /> : <Navigate to="/login" replace />}>
            <Route index element={getDashboardComponent()} />
            <Route path="queue" element={getDashboardComponent()} />
            <Route path="patients" element={<Patients />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="prescriptions" element={<Prescriptions />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="earnings" element={<Earnings />} />
            <Route path="export" element={<DataExport />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
        <Toaster />
      </div>
    </Router>
  )
}

export default App
