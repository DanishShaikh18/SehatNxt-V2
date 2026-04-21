import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Download, FileText, Calendar, Filter, CheckCircle } from 'lucide-react'

export default function DataExport() {
  const [selectedFormat, setSelectedFormat] = useState('csv')
  const [selectedData, setSelectedData] = useState('all')
  const [dateRange, setDateRange] = useState('month')

  const exportFormats = [
    { value: 'csv', label: 'CSV (Comma Separated Values)', description: 'Best for spreadsheet applications' },
    { value: 'excel', label: 'Excel (.xlsx)', description: 'Microsoft Excel format' },
    { value: 'pdf', label: 'PDF Report', description: 'Formatted document for printing' },
    { value: 'json', label: 'JSON', description: 'For developers and API integration' }
  ]

  const dataTypes = [
    { value: 'all', label: 'All Data', description: 'Complete practice data' },
    { value: 'patients', label: 'Patient Records', description: 'Patient demographics and history' },
    { value: 'appointments', label: 'Appointments', description: 'Appointment schedules and status' },
    { value: 'prescriptions', label: 'Prescriptions', description: 'Medication records' },
    { value: 'earnings', label: 'Financial Data', description: 'Revenue and payment records' }
  ]

  const dateRanges = [
    { value: 'week', label: 'Last 7 days' },
    { value: 'month', label: 'Last 30 days' },
    { value: 'quarter', label: 'Last 3 months' },
    { value: 'year', label: 'Last 12 months' },
    { value: 'all', label: 'All time' }
  ]

  const recentExports = [
    {
      id: 1,
      type: 'Patient Records',
      format: 'CSV',
      date: '2024-01-15 14:30',
      size: '2.4 MB',
      status: 'completed'
    },
    {
      id: 2,
      type: 'Financial Report',
      format: 'Excel',
      date: '2024-01-14 09:15',
      size: '1.8 MB',
      status: 'completed'
    },
    {
      id: 3,
      type: 'Appointments',
      format: 'PDF',
      date: '2024-01-13 16:45',
      size: '3.1 MB',
      status: 'processing'
    }
  ]

  const handleExport = () => {
    // Mock export functionality
    alert(`Exporting ${selectedData} data in ${selectedFormat} format for ${dateRange}`)
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="text-green-600" size={16} />
      case 'processing':
        return <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Export</h1>
          <p className="text-slate-500">Export your practice data in various formats</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Export Configuration */}
        <div className="lg:col-span-2 space-y-6">
          {/* Data Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Select Data to Export</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {dataTypes.map(type => (
                <label key={type.value} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="data"
                    value={type.value}
                    checked={selectedData === type.value}
                    onChange={(e) => setSelectedData(e.target.value)}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-medium text-slate-900">{type.label}</div>
                    <div className="text-sm text-slate-500">{type.description}</div>
                  </div>
                </label>
              ))}
            </CardContent>
          </Card>

          {/* Format Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Export Format</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {exportFormats.map(format => (
                <label key={format.value} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="format"
                    value={format.value}
                    checked={selectedFormat === format.value}
                    onChange={(e) => setSelectedFormat(e.target.value)}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-medium text-slate-900">{format.label}</div>
                    <div className="text-sm text-slate-500">{format.description}</div>
                  </div>
                </label>
              ))}
            </CardContent>
          </Card>

          {/* Date Range */}
          <Card>
            <CardHeader>
              <CardTitle>Date Range</CardTitle>
            </CardHeader>
            <CardContent>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {dateRanges.map(range => (
                  <option key={range.value} value={range.value}>
                    {range.label}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          {/* Export Button */}
          <Button 
            onClick={handleExport}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-6 rounded-xl font-bold shadow-lg shadow-blue-200 transition-all active:scale-95"
          >
            <Download className="mr-2" size={20} />
            Export Data
          </Button>
        </div>

        {/* Recent Exports */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Exports</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {recentExports.map(export_ => (
                <div key={export_.id} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg">
                  <div className="flex-1">
                    <div className="font-medium text-slate-900">{export_.type}</div>
                    <div className="text-sm text-slate-500">{export_.format} · {export_.size}</div>
                    <div className="text-xs text-slate-400">{export_.date}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(export_.status)}
                    {export_.status === 'completed' && (
                      <Button variant="outline" size="sm">
                        <Download size={16} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Export Guidelines */}
          <Card>
            <CardHeader>
              <CardTitle>Export Guidelines</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <div className="flex items-start gap-2">
                <FileText className="text-slate-400 mt-0.5" size={16} />
                <div>Exports are generated securely and include only your practice data</div>
              </div>
              <div className="flex items-start gap-2">
                <Calendar className="text-slate-400 mt-0.5" size={16} />
                <div>Large exports may take several minutes to process</div>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="text-slate-400 mt-0.5" size={16} />
                <div>All exports comply with healthcare data regulations</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
