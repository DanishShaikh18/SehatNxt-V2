import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Users, FileText, Plus, Building2, Calendar, Clock, Stethoscope, Activity } from 'lucide-react'

export default function DoctorDashboard() {
  const [activeTab, setActiveTab] = useState('queue')
  const [showPrescription, setShowPrescription] = useState(false)

  const mockPatients = [
    {
      id: 1,
      name: 'Rahul Kumar',
      age: 35,
      token: 12,
      complaint: 'Chest pain and breathing difficulty',
      time: '10:30 AM',
      status: 'waiting'
    },
    {
      id: 2,
      name: 'Priya Sharma',
      age: 28,
      token: 13,
      complaint: 'Fever and headache',
      time: '10:45 AM',
      status: 'waiting'
    },
    {
      id: 3,
      name: 'Amit Verma',
      age: 42,
      token: 14,
      complaint: 'Joint pain',
      time: '11:00 AM',
      status: 'waiting'
    }
  ]

  const mockPrescriptions = [
    {
      id: 1,
      patientName: 'Sita Devi',
      date: '2024-01-15',
      diagnosis: 'Hypertension',
      medicines: ['Amlodipine 5mg', 'Losartan 50mg'],
      status: 'completed'
    },
    {
      id: 2,
      patientName: 'Rajesh Kumar',
      date: '2024-01-14',
      diagnosis: 'Diabetes Type 2',
      medicines: ['Metformin 500mg', 'Glimepiride 2mg'],
      status: 'completed'
    }
  ]

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctor Dashboard</h1>
          <p className="text-slate-500">Manage your patients and prescriptions</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setShowPrescription(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
          >
            <FileText size={20} />
            New Prescription
          </Button>
        </div>
      </div>

      {/* Doctor Info */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <Stethoscope className="text-blue-600" size={32} />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-slate-900">Dr. Rahul Sharma</h2>
              <p className="text-slate-500">Cardiologist - City General Hospital</p>
              <div className="flex items-center gap-4 mt-2 text-sm text-slate-600">
                <span className="flex items-center gap-1">
                  <Users size={16} />
                  25 patients today
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={16} />
                  Available: 9AM - 5PM
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tab Navigation */}
      <div className="flex gap-2 p-1 bg-slate-100 rounded-lg">
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-md transition-all ${
            activeTab === 'queue'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users size={16} />
          My Queue
        </button>
        <button
          onClick={() => setActiveTab('prescriptions')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-md transition-all ${
            activeTab === 'prescriptions'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText size={16} />
          Prescriptions
        </button>
        <button
          onClick={() => setActiveTab('clinic')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-md transition-all ${
            activeTab === 'clinic'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 size={16} />
          Clinic Info
        </button>
      </div>

      {/* Queue Management */}
      {activeTab === 'queue' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users size={20} />
              Patient Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockPatients.map(patient => (
                <div key={patient.id} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-bold">{patient.token}</span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900">{patient.name}</h3>
                        <p className="text-sm text-slate-500">Age: {patient.age} | Time: {patient.time}</p>
                        <p className="text-sm text-slate-600 mt-1">{patient.complaint}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        View Details
                      </Button>
                      <Button size="sm" className="bg-green-600 hover:bg-green-700">
                        Start Consultation
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Prescriptions */}
      {activeTab === 'prescriptions' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText size={20} />
              Recent Prescriptions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockPrescriptions.map(prescription => (
                <div key={prescription.id} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">{prescription.patientName}</h3>
                      <p className="text-sm text-slate-500">{prescription.date}</p>
                    </div>
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                      {prescription.status}
                    </span>
                  </div>
                  <div className="mb-2">
                    <p className="text-sm font-medium text-slate-700">Diagnosis:</p>
                    <p className="text-sm text-slate-600">{prescription.diagnosis}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700">Medicines:</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {prescription.medicines.map((medicine, index) => (
                        <span key={index} className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs">
                          {medicine}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clinic Information */}
      {activeTab === 'clinic' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Clinic Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium text-slate-700">Clinic Name</p>
                <p className="text-slate-900">City General Hospital</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-700">Address</p>
                <p className="text-slate-900">123 Main Street, City</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-700">Phone</p>
                <p className="text-slate-900">+91 98765 43210</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-700">Working Hours</p>
                <p className="text-slate-900">Monday - Saturday: 9AM - 8PM</p>
                <p className="text-slate-900">Sunday: 10AM - 2PM</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Join Another Clinic</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-600">
                Join other clinics in the network to expand your practice
              </p>
              <Button className="w-full" variant="outline">
                <Building2 size={20} className="mr-2" />
                Browse Clinics
              </Button>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">
                <Plus size={20} className="mr-2" />
                Create New Clinic
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Prescription Modal */}
      {showPrescription && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">Create Prescription</h2>
              <button
                onClick={() => setShowPrescription(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>
            
            <form className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Patient Name</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter patient name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Age</label>
                  <input
                    type="number"
                    className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter age"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Diagnosis</label>
                <textarea
                  className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Enter diagnosis"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Medicines</label>
                <div className="space-y-2">
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Medicine 1"
                  />
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Medicine 2"
                  />
                  <Button type="button" variant="outline" className="w-full">
                    <Plus size={16} className="mr-2" />
                    Add Medicine
                  </Button>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Advice</label>
                <textarea
                  className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Enter advice for patient"
                />
              </div>
              
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPrescription(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1 bg-blue-600 hover:bg-blue-700">
                  Save Prescription
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
