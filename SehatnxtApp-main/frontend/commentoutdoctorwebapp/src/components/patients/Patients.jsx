import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { MOCK_DATA } from '@/lib/mockData'
import PatientCard from './PatientCard'
import PatientsTable from './PatientsTable'
import AddPatientModal from './AddPatientModal'
import PatientDetailsModal from './PatientDetailsModal'

export default function Patients() {
  const [viewMode, setViewMode] = useState('cards') // 'cards' or 'table'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)

  // Enhanced mock data with patient-specific fields
  const patients = MOCK_DATA.patients.map(patient => ({
    ...patient,
    tokenId: `T${String(patient.id).padStart(3, '0')}`,
    appointmentTime: '10:30 AM',
    visitType: 'In-Clinic',
    status: 'Waiting'
  }))

  const handleViewDetails = (patient) => {
    setSelectedPatient(patient)
    setIsDetailsModalOpen(true)
  }

  const handleAddPatient = () => {
    setIsAddModalOpen(false)
    // Refresh patients list here
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="text-slate-500">Manage your patient records and appointments</p>
        </div>
        <Button 
          onClick={() => setIsAddModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700"
        >
          Add New Patient
        </Button>
      </div>

      {/* View Toggle */}
      <div className="flex gap-2">
        <Button
          variant={viewMode === 'cards' ? 'default' : 'outline'}
          onClick={() => setViewMode('cards')}
        >
          Card View
        </Button>
        <Button
          variant={viewMode === 'table' ? 'default' : 'outline'}
          onClick={() => setViewMode('table')}
        >
          Table View
        </Button>
      </div>

      {/* Patients Display */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {patients.map((patient) => (
            <PatientCard
              key={patient.id}
              patient={patient}
              onClick={() => handleViewDetails(patient)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <PatientsTable
            patients={patients}
            onViewDetails={handleViewDetails}
          />
        </div>
      )}

      {/* Modals */}
      <AddPatientModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddPatient}
      />

      <PatientDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        patient={selectedPatient}
      />
    </div>
  )
}
