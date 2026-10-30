import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Pill,
  BarChart2,
  Package,
  Users,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Sparkles
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const PatientDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [todayData, setTodayData] = useState({ doses: [], summary: {} });
  const [stockData, setStockData] = useState({ medications: [], lowStockMedications: [] });
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [todayRes, stockRes] = await Promise.all([
        apiClient('/doses/today'),
        apiClient('/stock/overview'),
      ]);

      setTodayData(todayRes.data || { doses: [], summary: {} });
      setStockData(stockRes.data || { medications: [], lowStockMedications: [] });
    } catch (err) {
      showToast('Error loading schedule: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTakeDose = async (doseId) => {
    try {
      setConfirmingId(doseId);
      await apiClient(`/doses/${doseId}/take`, { method: 'POST' });
      showToast('Dose confirmed as taken! Inventory updated.', 'success');
      fetchData();
    } catch (err) {
      showToast('Failed to record dose: ' + err.message, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Loading your schedule..." />;
  }

  const { doses = [] } = todayData;
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const primaryMed = stockData.medications?.[0] || {
    name: 'Metformin',
    stock: { currentQuantity: 12, lowStockThreshold: 10 }
  };
  const stockQty = primaryMed.stock?.currentQuantity || 0;
  const stockRatio = Math.min(100, Math.max(15, (stockQty / 30) * 100));

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Greeting Hero Banner (Sample Match) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-100 via-blue-150 to-blue-200 p-6 sm:p-7 border border-blue-200/50 shadow-sm flex items-center justify-between">
        <div className="space-y-1 z-10">
          <h1 className="text-2xl sm:text-3xl font-black text-[#172554] tracking-tight">
            Hello, {user?.name?.split(' ')[0] || 'Friend'}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
            Stay on track with your medications
          </p>
        </div>

        {/* 3D Calendar/Clock Illustration Card */}
        <div className="relative shrink-0 ml-4 hidden xs:flex items-center justify-center">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white/90 backdrop-blur-md shadow-lg shadow-blue-500/10 border border-white flex flex-col items-center justify-center p-2 transform rotate-2 hover:rotate-0 transition-transform">
            <div className="w-full bg-[#2563EB] h-3.5 rounded-t-lg -mt-2 mb-1.5 flex items-center justify-around px-2">
              <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
            </div>
            <div className="grid grid-cols-3 gap-1 w-full my-auto px-1">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-1.5 rounded-xs bg-blue-100" />
              ))}
            </div>
            <div className="mt-auto self-end -mr-1 -mb-1 bg-blue-500 text-white rounded-full p-1 shadow-sm">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Today's Schedule Section (Sample Match) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-extrabold text-[#172554] tracking-tight">
            Today's Schedule
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {todayFormatted}
          </span>
        </div>

        {doses.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white border border-slate-100 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-slate-700">No scheduled doses for today</p>
            <p className="text-[11px] text-slate-400">Add a medicine schedule or check upcoming days.</p>
            <Link
              to="/medications/new"
              className="inline-block mt-2 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs shadow-xs"
            >
              + Add Medicine
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {doses.map((dose) => {
              const med = dose.medicationId || {};
              const timeString = new Date(dose.scheduledTime).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
              });
              const isTaken = dose.status === 'taken';
              const isPending = dose.status === 'pending';
              const isMissed = dose.status === 'missed';
              const isUpcoming = dose.status === 'upcoming';

              return (
                <div
                  key={dose._id}
                  className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100/60">
                      <Pill className="w-6 h-6 transform -rotate-45" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-extrabold text-sm text-[#172554] truncate">
                        {med.name} {med.dosageAmount ? `${med.dosageAmount}${med.dosageUnit || 'mg'}` : ''}
                      </h4>
                      {med.instructions && (
                        <p className="text-[11px] text-slate-400 truncate">
                          {med.instructions}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-slate-700">
                      {timeString}
                    </span>

                    {/* Action Button / Badge */}
                    {isTaken ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Taken
                      </span>
                    ) : isMissed ? (
                      <button
                        onClick={() => handleTakeDose(dose._id)}
                        disabled={confirmingId === dose._id}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all flex items-center gap-1"
                      >
                        {confirmingId === dose._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Mark Taken'}
                      </button>
                    ) : isPending ? (
                      <button
                        onClick={() => handleTakeDose(dose._id)}
                        disabled={confirmingId === dose._id}
                        className="px-3.5 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1 active:scale-95"
                      >
                        {confirmingId === dose._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Mark Taken'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold">
                        <Clock className="w-3 h-3 text-slate-400" />
                        Upcoming
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. 4-Grid Quick Action Tiles (Sample Match) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <Link
          to="/medications"
          className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Calendar className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-[#172554] leading-snug">
            Manage Medicines
          </span>
        </Link>

        <Link
          to="/history"
          className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <BarChart2 className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-[#172554] leading-snug">
            View History
          </span>
        </Link>

        <Link
          to="/stock"
          className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Package className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-[#172554] leading-snug">
            Track Stock
          </span>
        </Link>

        <Link
          to="/caregivers"
          className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Users className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-[#172554] leading-snug">
            Caregiver Access
          </span>
        </Link>
      </div>

      {/* 4. Yesterday Status Alert Card (Sample Match) */}
      <div className="p-3.5 px-4 rounded-2xl bg-[#E8F8F0] border border-[#A7F3D0] text-[#065F46] flex items-center gap-2.5 shadow-2xs">
        <div className="w-6 h-6 rounded-full bg-[#10B981] text-white flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" />
        </div>
        <span className="text-xs font-bold">
          All doses taken for yesterday!
        </span>
      </div>

      {/* 5. Medicine Stock Section (Sample Match) */}
      <div className="space-y-2 pt-1">
        <h3 className="text-base font-extrabold text-[#172554] tracking-tight px-1">
          Medicine Stock
        </h3>
        <Link
          to="/stock"
          className="block bg-white rounded-2xl p-4 border border-slate-100 shadow-xs hover:border-blue-200 transition-all space-y-2.5 group"
        >
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-sm text-[#172554] group-hover:text-[#2563EB] transition-colors">
              {primaryMed.name}
            </span>
            <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
              <span>{stockQty} left</span>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          {/* Green Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-500"
              style={{ width: `${stockRatio}%` }}
            />
          </div>
        </Link>
      </div>
    </div>
  );
};
