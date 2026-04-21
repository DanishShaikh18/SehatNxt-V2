import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Users, Clock, Plus, Play, Pause, UserPlus, Activity, Building2 } from 'lucide-react'

export default function ReceptionistDashboard() {
  const [queues, setQueues] = useState([
    {
      id: 1,
      doctorName: 'Dr. Rahul Sharma',
      specialty: 'Cardiologist',
      currentToken: 12,
      totalPatients: 25,
      status: 'active',
      waitTime: '15 min'
    },
    {
      id: 2,
      doctorName: 'Dr. Priya Singh',
      specialty: 'Pediatrician',
      currentToken: 8,
      totalPatients: 18,
      status: 'active',
      waitTime: '10 min'
    },
    {
      id: 3,
      doctorName: 'Dr. Amit Verma',
      specialty: 'Orthopedic',
      currentToken: 5,
      totalPatients: 12,
      status: 'break',
      waitTime: '20 min'
    }
  ])

  const [showAddPatient, setShowAddPatient] = useState(false)

  const handleTokenControl = (queueId, action) => {
    setQueues(queues.map(queue => {
      if (queue.id === queueId) {
        if (action === 'next') {
          return { ...queue, currentToken: queue.currentToken + 1 }
        } else if (action === 'pause') {
          return { ...queue, status: queue.status === 'active' ? 'paused' : 'active' }
        }
      }
      return queue
    }))
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-700'
      case 'paused':
        return 'bg-yellow-100 text-yellow-700'
      case 'break':
        return 'bg-red-100 text-red-700'
      default:
        return 'bg-slate-100 text-slate-700'
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Receptionist Dashboard</h1>
          <p className="text-slate-500">Manage queues and patient flow</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setShowAddPatient(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
          >
            <UserPlus size={20} />
            Add Patient
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="text-blue-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-slate-500">Total Patients</p>
                <p className="text-xl font-bold text-slate-900">55</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <Activity className="text-green-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-slate-500">Active Doctors</p>
                <p className="text-xl font-bold text-slate-900">2</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                <Clock className="text-yellow-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-slate-500">Avg Wait Time</p>
                <p className="text-xl font-bold text-slate-900">12 min</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <Building2 className="text-purple-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-slate-500">Clinic</p>
                <p className="text-xl font-bold text-slate-900">City General</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Queue Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users size={20} />
            Queue Status - All Doctors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {queues.map(queue => (
              <div key={queue.id} className="border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{queue.doctorName}</h3>
                    <p className="text-sm text-slate-500">{queue.specialty}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(queue.status)}`}>
                    {queue.status}
                  </span>
                </div>
                
                <div className="grid grid-cols-3 gap-4 mb-3">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">{queue.currentToken}</p>
                    <p className="text-xs text-slate-500">Current Token</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-900">{queue.totalPatients}</p>
                    <p className="text-xs text-slate-500">Total Patients</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-orange-600">{queue.waitTime}</p>
                    <p className="text-xs text-slate-500">Wait Time</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTokenControl(queue.id, 'next')}
                    className="flex items-center gap-1"
                  >
                    <Play size={16} />
                    Next Token
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTokenControl(queue.id, 'pause')}
                    className="flex items-center gap-1"
                  >
                    <Pause size={16} />
                    {queue.status === 'active' ? 'Pause' : 'Resume'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Add Patient Modal */}
      {showAddPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">Add New Patient</h2>
              <button
                onClick={() => setShowAddPatient(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>
            
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Patient Name</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter patient name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Phone Number</label>
                <input
                  type="tel"
                  className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter phone number"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Select Doctor</label>
                <select className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {queues.map(queue => (
                    <option key={queue.id} value={queue.id}>
                      {queue.doctorName} - {queue.specialty}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddPatient(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1 bg-blue-600 hover:bg-blue-700">
                  Add Patient
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
