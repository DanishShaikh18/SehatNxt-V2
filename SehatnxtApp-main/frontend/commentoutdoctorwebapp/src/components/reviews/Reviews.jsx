import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Star, Search, Filter } from 'lucide-react'

export default function Reviews() {
  const [searchTerm, setSearchTerm] = useState('')

  // Mock reviews data
  const reviews = [
    {
      id: 1,
      patientName: 'Sita Verma',
      rating: 5,
      comment: 'Very patient and understanding doctor. Took time to explain everything clearly.',
      date: '2024-01-15',
      appointmentType: 'Video Consult',
      image: 'https://randomuser.me/api/portraits/women/65.jpg'
    },
    {
      id: 2,
      patientName: 'Rajesh Kumar',
      rating: 4,
      comment: 'Good treatment but wait time was long. Otherwise excellent service.',
      date: '2024-01-14',
      appointmentType: 'In-Clinic',
      image: 'https://randomuser.me/api/portraits/men/22.jpg'
    },
    {
      id: 3,
      patientName: 'Anita Sharma',
      rating: 5,
      comment: 'Dr. Sharma is very knowledgeable and caring. Highly recommended!',
      date: '2024-01-13',
      appointmentType: 'Video Consult',
      image: 'https://randomuser.me/api/portraits/women/33.jpg'
    },
    {
      id: 4,
      patientName: 'Mohammed Ali',
      rating: 4,
      comment: 'Professional and thorough examination. Medications were effective.',
      date: '2024-01-12',
      appointmentType: 'In-Clinic',
      image: 'https://randomuser.me/api/portraits/men/45.jpg'
    }
  ]

  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        size={16}
        className={i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}
      />
    ))
  }

  const averageRating = reviews.reduce((acc, review) => acc + review.rating, 0) / reviews.length

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Reviews</h1>
          <p className="text-slate-500">Manage and respond to patient feedback</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="flex items-center gap-1">
              <span className="text-2xl font-bold text-slate-900">{averageRating.toFixed(1)}</span>
              <div className="flex">
                {renderStars(Math.round(averageRating))}
              </div>
            </div>
            <p className="text-sm text-slate-500">{reviews.length} total reviews</p>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Search reviews..."
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg hover:bg-slate-50">
          <Filter size={20} />
          Filter
        </button>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews
          .filter(review => 
            review.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            review.comment.toLowerCase().includes(searchTerm.toLowerCase())
          )
          .map(review => (
            <Card key={review.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <img
                      src={review.image}
                      alt={review.patientName}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-slate-900">{review.patientName}</h3>
                        <span className="text-sm text-slate-500">·</span>
                        <span className="text-sm text-slate-500">{review.date}</span>
                        <span className="text-sm text-slate-500">·</span>
                        <span className="text-sm text-blue-600">{review.appointmentType}</span>
                      </div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex">
                          {renderStars(review.rating)}
                        </div>
                        <span className="text-sm text-slate-500">({review.rating}.0)</span>
                      </div>
                      <p className="text-slate-700">{review.comment}</p>
                    </div>
                  </div>
                  <button className="text-blue-600 hover:text-blue-700 text-sm font-medium">
                    Reply
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
      </div>

      {reviews.length === 0 && (
        <div className="text-center py-12">
          <p className="text-slate-500">No reviews found</p>
        </div>
      )}
    </div>
  )
}
