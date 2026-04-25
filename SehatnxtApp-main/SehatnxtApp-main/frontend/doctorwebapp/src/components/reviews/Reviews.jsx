import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Star, Search, Filter } from 'lucide-react';

const REVIEWS = [
  {
    id: 1,
    patientName: 'Sita Verma',
    rating: 5,
    comment: 'Very patient and understanding doctor. Took time to explain everything clearly.',
    date: '2024-01-15',
    appointmentType: 'Video Consult',
    image: 'https://randomuser.me/api/portraits/women/65.jpg',
  },
  {
    id: 2,
    patientName: 'Rajesh Kumar',
    rating: 4,
    comment: 'Good treatment but wait time was long. Otherwise excellent service.',
    date: '2024-01-14',
    appointmentType: 'In-Clinic',
    image: 'https://randomuser.me/api/portraits/men/22.jpg',
  },
  {
    id: 3,
    patientName: 'Anita Sharma',
    rating: 5,
    comment: 'Dr. Sharma is very knowledgeable and caring. Highly recommended!',
    date: '2024-01-13',
    appointmentType: 'Video Consult',
    image: 'https://randomuser.me/api/portraits/women/33.jpg',
  },
  {
    id: 4,
    patientName: 'Mohammed Ali',
    rating: 4,
    comment: 'Professional and thorough examination. Medications were effective.',
    date: '2024-01-12',
    appointmentType: 'In-Clinic',
    image: 'https://randomuser.me/api/portraits/men/45.jpg',
  },
];

export default function Reviews() {
  const [searchTerm, setSearchTerm] = useState('');

  const renderStars = (rating) =>
    Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        size={16}
        className={i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}
      />
    ));

  const reviews = REVIEWS.filter(
    (review) =>
      review.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      review.comment.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const averageRating = REVIEWS.reduce((acc, review) => acc + review.rating, 0) / REVIEWS.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Reviews</h1>
          <p className="text-slate-500">Manage and respond to patient feedback</p>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1">
            <span className="text-2xl font-bold text-slate-900">{averageRating.toFixed(1)}</span>
            <div className="flex">{renderStars(Math.round(averageRating))}</div>
          </div>
          <p className="text-sm text-slate-500">{REVIEWS.length} total reviews</p>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search reviews..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 hover:bg-slate-50"
        >
          <Filter size={20} />
          Filter
        </button>
      </div>

      <div className="space-y-4">
        {reviews.map((review) => (
          <Card key={review.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex flex-1 items-start gap-4">
                  <img
                    src={review.image}
                    alt=""
                    className="h-12 w-12 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{review.patientName}</h3>
                      <span className="text-sm text-slate-500">·</span>
                      <span className="text-sm text-slate-500">{review.date}</span>
                      <span className="text-sm text-slate-500">·</span>
                      <span className="text-sm text-blue-600">{review.appointmentType}</span>
                    </div>
                    <div className="mb-2 flex items-center gap-2">
                      <div className="flex">{renderStars(review.rating)}</div>
                      <span className="text-sm text-slate-500">({review.rating}.0)</span>
                    </div>
                    <p className="text-slate-700">{review.comment}</p>
                  </div>
                </div>
                <button type="button" className="text-sm font-medium text-blue-600 hover:text-blue-700">
                  Reply
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {reviews.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-slate-500">No reviews found</p>
        </div>
      )}
    </div>
  );
}
