import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import { 
  User, CheckCircle, Info, Stethoscope, 
  CreditCard, Receipt, CheckCircle2, ChevronRight, Loader2,
  CalendarDays, Clock
} from 'lucide-react';
import { bookQueueSlot } from '../services/booking';
import { getApiErrorDetail } from '../services/api';

const PaymentScreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};
  const [isProcessing, setIsProcessing] = useState(false);

  const {
      doctorName = 'Omkar Shewale',
      doctorFee = 500,
      specialty = 'Internal Medicine',
      date = '2026-04-23',
      time = '9:15 am',
      slotId = '',
      doctorId = '',
  } = state;

  const platformFee = 0;
  const handlingCharge = 0;
  const totalToPay = 0;

  const formattedDate = (() => {
      if (!date) return '—';
      const d = new Date(date + 'T00:00');
      return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  })();

  const handleFinalPayment = async () => {
    if (!slotId) {
        alert('Slot missing. Please go back and select again.');
        return;
    }
    setIsProcessing(true);
    try {
        const token = await bookQueueSlot(slotId);
        navigate('/booking-success', {
            state: {
                appointmentId: String(token.id),
                tokenNumber: String(token.token_number),
                doctorName, specialty, date: formattedDate, time, doctorId, queueDate: date,
            },
            replace: true
        });
    } catch (e) {
        alert(`Booking failed: ${getApiErrorDetail(e)}`);
    } finally {
        setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      <Header
        variant="compact"
        title="Checkout"
        subtitle="Finalize your appointment"
        showBack
      />

      {/* 🔹 MAIN CONTENT (Split Layout for PC) */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Summary & Doctor Details */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Booking Summary</h3>
              
              <div className="flex items-center gap-5 mb-8">
                <div className="w-20 h-20 rounded-3xl bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0">
                  <User size={40} className="text-slate-300" strokeWidth={1.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-black text-slate-800 leading-tight">{doctorName}</h2>
                  <p className="text-sm font-bold text-blue-500 mt-1">{specialty}</p>
                </div>
              </div>

              <div className="space-y-4 pt-6 border-t border-slate-50">
                <div className="flex items-center gap-4 text-slate-600">
                  <div className="p-2 bg-blue-50 rounded-lg"><CalendarDays size={18} className="text-blue-500" /></div>
                  <span className="text-sm font-bold">{formattedDate}</span>
                </div>
                <div className="flex items-center gap-4 text-slate-600">
                  <div className="p-2 bg-blue-50 rounded-lg"><Clock size={18} className="text-blue-500" /></div>
                  <span className="text-sm font-bold">{time}</span>
                </div>
                <div className="mt-4 bg-green-50 px-4 py-2 rounded-xl border border-green-100 inline-flex items-center gap-2">
                  <CheckCircle size={14} className="text-green-600" />
                  <span className="text-green-700 text-[11px] font-black uppercase tracking-wider">Confirmed Booking</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Bill & Confirm */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* BILL DETAILS */}
            <div className="bg-white p-6 md:p-10 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-8">Bill Details</h3>
              
              <div className="space-y-5">
                <div className="flex justify-between items-center text-slate-600">
                  <div className="flex items-center gap-4">
                    <Stethoscope size={20} className="text-slate-400" />
                    <span className="text-sm md:text-base font-bold">Consultation Fee</span>
                  </div>
                  <span className="text-base font-black text-slate-800">₹{doctorFee}</span>
                </div>

                <div className="flex justify-between items-center text-blue-500">
                  <div className="flex items-center gap-4">
                    <CreditCard size={20} className="text-blue-400" />
                    <span className="text-sm md:text-base font-bold">Booking Fee (10%)</span>
                  </div>
                  <span className="text-base font-black">₹{platformFee}</span>
                </div>

                <div className="flex justify-between items-center text-slate-600">
                  <div className="flex items-center gap-4">
                    <Receipt size={20} className="text-slate-400" />
                    <span className="text-sm md:text-base font-bold">Handling Charges</span>
                  </div>
                  <span className="text-base font-black text-slate-800">₹{handlingCharge}</span>
                </div>

                <div className="border-t-2 border-dashed border-slate-100 my-6 pt-6">
                  <div className="flex justify-between items-center">
                    <span className="text-base md:text-lg font-black text-slate-800">Total to Pay Now</span>
                    <span className="text-4xl font-black text-slate-900 tracking-tighter">₹{totalToPay}</span>
                  </div>
                </div>

                <div className="bg-[#F6FFF6] p-5 rounded-2xl flex gap-4 border border-green-100">
                  <Info size={20} className="text-green-600 shrink-0 mt-0.5" />
                  <p className="text-xs md:text-sm text-green-800 font-bold leading-relaxed">
                    No online payment needed. The consultation fee of <span className="font-black text-green-950 underline decoration-green-300">₹{doctorFee}</span> is payable directly at the hospital.
                  </p>
                </div>
              </div>
            </div>

            {/* PAYMENT METHOD & CONFIRM (Inside Column for PC) */}
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6">Payment Method</h3>
              <div className="flex items-center justify-between bg-slate-50 border-2 border-green-500/20 p-5 rounded-3xl mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-500 rounded-2xl flex items-center justify-center shadow-lg shadow-green-200">
                    <CheckCircle2 size={28} className="text-white" strokeWidth={2.5} />
                  </div>
                  <div>
                    <span className="text-sm font-black text-slate-800 uppercase block leading-none">Confirm to book</span>
                    <span className="text-[10px] font-bold text-slate-400 mt-1 uppercase">Pay at hospital</span>
                  </div>
                </div>
                <CheckCircle size={24} className="text-green-500" />
              </div>

              {/* PC ONLY BUTTON */}
              <button
                onClick={handleFinalPayment}
                disabled={isProcessing}
                className={`
                  hidden md:flex w-full h-16 rounded-[1.5rem] items-center justify-center gap-3 transition-all font-black text-base shadow-2xl
                  ${isProcessing 
                    ? 'bg-slate-100 text-slate-400' 
                    : 'bg-[#00D061] hover:bg-[#00B856] text-white shadow-green-100 hover:scale-[1.01] active:scale-[0.98]'
                  }
                `}
              >
                {isProcessing ? <Loader2 className="animate-spin" /> : <>CONFIRM BOOKING <ChevronRight size={24} strokeWidth={3} /></>}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* 🔹 MOBILE STICKY FOOTER */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 px-6 py-5 md:hidden flex items-center justify-between z-50">
        <div className="flex flex-col">
          <span className="text-2xl font-black text-slate-900 tracking-tighter">₹{totalToPay}</span>
          <button className="text-[10px] text-blue-500 font-black uppercase mt-1 tracking-widest">Detailed Bill</button>
        </div>
        <button
          onClick={handleFinalPayment}
          disabled={isProcessing}
          className={`
            w-[60%] h-14 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-xl font-black text-sm
            ${isProcessing 
              ? 'bg-slate-100 text-slate-400' 
              : 'bg-[#00D061] text-white shadow-green-100 active:scale-95'
            }
          `}
        >
          {isProcessing ? <Loader2 className="animate-spin" /> : <>CONFIRM <ChevronRight size={20} strokeWidth={3} /></>}
        </button>
      </footer>
    </div>
  );
};

export default PaymentScreen;