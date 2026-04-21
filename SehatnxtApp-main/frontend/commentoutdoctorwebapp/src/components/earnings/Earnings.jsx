import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Wallet, TrendingUp, Calendar, Download, Filter } from 'lucide-react'

export default function Earnings() {
  const [selectedPeriod, setSelectedPeriod] = useState('month')
  const [searchTerm, setSearchTerm] = useState('')

  // Mock earnings data
  const earningsData = [
    {
      id: 1,
      date: '2024-01-15',
      patientName: 'Rahul Sharma',
      service: 'Video Consultation',
      amount: 500,
      status: 'completed',
      paymentMethod: 'Online'
    },
    {
      id: 2,
      date: '2024-01-14',
      patientName: 'Priya Singh',
      service: 'In-Clinic Consultation',
      amount: 800,
      status: 'completed',
      paymentMethod: 'Cash'
    },
    {
      id: 3,
      date: '2024-01-13',
      patientName: 'Amit Verma',
      service: 'Follow-up Consultation',
      amount: 300,
      status: 'completed',
      paymentMethod: 'Online'
    },
    {
      id: 4,
      date: '2024-01-12',
      patientName: 'Sita Verma',
      service: 'Video Consultation',
      amount: 500,
      status: 'pending',
      paymentMethod: 'Online'
    },
    {
      id: 5,
      date: '2024-01-11',
      patientName: 'Rajesh Kumar',
      service: 'In-Clinic Consultation',
      amount: 800,
      status: 'completed',
      paymentMethod: 'Card'
    }
  ]

  // Calculate statistics
  const totalEarnings = earningsData
    .filter(e => e.status === 'completed')
    .reduce((sum, e) => sum + e.amount, 0)
  
  const pendingEarnings = earningsData
    .filter(e => e.status === 'pending')
    .reduce((sum, e) => sum + e.amount, 0)

  const averageEarning = totalEarnings / earningsData.filter(e => e.status === 'completed').length

  const periods = [
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'quarter', label: 'This Quarter' },
    { value: 'year', label: 'This Year' }
  ]

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-100'
      case 'pending':
        return 'text-yellow-600 bg-yellow-100'
      default:
        return 'text-gray-600 bg-gray-100'
    }
  }

  const getPaymentMethodIcon = (method) => {
    switch (method) {
      case 'Online':
        return 'Online'
      case 'Cash':
        return 'Cash'
      case 'Card':
        return 'Card'
      default:
        return 'Other'
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Earnings</h1>
          <p className="text-slate-500">Track your income and payment history</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2">
            <Download size={20} />
            Export Statement
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Earnings</p>
                <p className="text-2xl font-bold text-slate-900">Rs. {totalEarnings.toLocaleString()}</p>
                <p className="text-sm text-green-600 flex items-center gap-1 mt-1">
                  <TrendingUp size={16} />
                  +12% from last month
                </p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <Wallet className="text-green-600" size={24} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Pending Amount</p>
                <p className="text-2xl font-bold text-slate-900">Rs. {pendingEarnings.toLocaleString()}</p>
                <p className="text-sm text-slate-500 mt-1">2 transactions pending</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                <Calendar className="text-yellow-600" size={24} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Average per Consult</p>
                <p className="text-2xl font-bold text-slate-900">Rs. {averageEarning.toFixed(0)}</p>
                <p className="text-sm text-slate-500 mt-1">Based on completed consultations</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <TrendingUp className="text-blue-600" size={24} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex justify-between items-center">
        <div className="flex gap-4">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {periods.map(period => (
              <option key={period.value} value={period.value}>
                {period.label}
              </option>
            ))}
          </select>
          <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg hover:bg-slate-50">
            <Filter size={20} />
            Filter
          </button>
        </div>
        <div className="relative">
          <input
            type="text"
            placeholder="Search transactions..."
            className="pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
        </div>
      </div>

      {/* Earnings Table */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Date</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Patient</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Service</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Payment Method</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Status</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-700">Amount</th>
                </tr>
              </thead>
              <tbody>
                {earningsData
                  .filter(earning => 
                    earning.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    earning.service.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(earning => (
                    <tr key={earning.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4 text-sm text-slate-700">{earning.date}</td>
                      <td className="py-3 px-4 text-sm text-slate-700">{earning.patientName}</td>
                      <td className="py-3 px-4 text-sm text-slate-700">{earning.service}</td>
                      <td className="py-3 px-4 text-sm text-slate-700">{getPaymentMethodIcon(earning.paymentMethod)}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(earning.status)}`}>
                          {earning.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-700 text-right font-medium">
                        Rs. {earning.amount}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {earningsData.length === 0 && (
        <div className="text-center py-12">
          <p className="text-slate-500">No earnings data found</p>
        </div>
      )}
    </div>
  )
}
