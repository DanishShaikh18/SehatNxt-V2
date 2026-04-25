import React from 'react';
import { MoreVertical, Video, MapPin, Clock } from 'lucide-react';
import { List } from 'react-window';
import { MOCK_DATA } from '@/lib/mockData';

const SHADOW = 'shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]';

function AppointmentRow({ index, style, appointments }) {
  const apt = appointments[index];
  return (
    <div style={style}>
      <div className="flex items-center gap-4 p-4 transition-colors hover:bg-slate-50/60">
        <div className="relative shrink-0">
          <img
            src={apt.image}
            alt=""
            className="h-12 w-12 rounded-full border border-slate-100 object-cover"
          />
          <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="truncate font-bold text-slate-900">{apt.patient}</h4>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock size={12} className="shrink-0" /> {apt.time}
            </span>
            <span className="h-1 w-1 shrink-0 rounded-full bg-slate-300" />
            <span>{apt.type}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {apt.mode === 'Video Consult' ? (
            <button
              type="button"
              className="rounded-full bg-blue-50 p-2.5 text-blue-600 transition-all hover:bg-blue-100 active:scale-95"
              aria-label="Video consult"
            >
              <Video size={18} />
            </button>
          ) : (
            <button
              type="button"
              className="rounded-full bg-emerald-50 p-2.5 text-emerald-600 transition-all hover:bg-emerald-100 active:scale-95"
              aria-label="In clinic"
            >
              <MapPin size={18} />
            </button>
          )}
          <button
            type="button"
            className="rounded-lg p-2 text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-600 active:scale-95"
            aria-label="More"
          >
            <MoreVertical size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

function AppointmentList() {
  return (
    <div
      className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white ${SHADOW}`}
    >
      <div className="flex items-center justify-between border-b border-slate-50 px-5 py-4">
        <h3 className="font-bold text-slate-800">Upcoming Appointments</h3>
        <button
          type="button"
          className="text-sm font-semibold text-blue-600 transition-all hover:text-blue-700 active:scale-95"
        >
          View All
        </button>
      </div>

      <div className="overflow-y-auto">
        <List
          rowComponent={AppointmentRow}
          rowCount={MOCK_DATA.appointments.length}
          rowHeight={72}
          rowProps={{ appointments: MOCK_DATA.appointments }}
          style={{ height: 420 }}
        />
      </div>
    </div>
  );
}

export default React.memo(AppointmentList);
