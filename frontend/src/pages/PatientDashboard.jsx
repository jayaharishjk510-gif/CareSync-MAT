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
  AlertCircle
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';

export const PatientDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [todayData, setTodayData] = useState({ doses: [], summary: {} });
  const [stockData, setStockData] = useState({ medications: [], lowStockMedications: [] });
  const [yesterdayStatus, setYesterdayStatus] = useState({ state: 'all_taken', message: 'All doses taken for yesterday!' });
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchData = async () => {
    try {
      const [todayRes, stockRes, historyRes] = await Promise.all([
        apiClient('/doses/today'),
        apiClient('/stock/overview'),
        apiClient('/doses/history?days=2').catch(() => ({ data: { doses: [] } }))
      ]);

      setTodayData(todayRes.data || { doses: [], summary: {} });
      setStockData(stockRes.data || { medications: [], lowStockMedications: [] });

      // Compute yesterday's real status
      const historyDoses = historyRes.data?.doses || [];
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

      const yesterdayDoses = historyDoses.filter((d) => {
        const dStr = new Date(d.scheduledTime).toISOString().split('T')[0];
        return dStr === yesterdayStr;
      });

      if (yesterdayDoses.length === 0) {
        setYesterdayStatus({ state: 'none', message: 'No doses scheduled for yesterday' });
      } else {
        const missed = yesterdayDoses.filter((d) => d.status === 'missed').length;
        if (missed === 0) {
          setYesterdayStatus({ state: 'all_taken', message: 'All doses taken for yesterday!' });
        } else {
          setYesterdayStatus({
            state: 'missed',
            message: `${missed} dose${missed > 1 ? 's' : ''} missed yesterday`
          });
        }
      }
    } catch (err) {
      showToast('Error loading dashboard: ' + err.message, 'error');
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
      // Update local state optimistically
      setTodayData((prev) => {
        const updatedDoses = prev.doses.map((d) =>
          d._id === doseId ? { ...d, status: 'taken', takenAt: new Date().toISOString() } : d
        );
        const taken = updatedDoses.filter((d) => d.status === 'taken').length;
        const total = updatedDoses.length;
        return {
          ...prev,
          doses: updatedDoses,
          summary: {
            ...prev.summary,
            taken,
            completionPercentage: total > 0 ? Math.round((taken / total) * 100) : 100
          }
        };
      });
      // Background sync
      fetchData();
    } catch (err) {
      showToast('Failed to record dose: ' + err.message, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const { doses = [] } = todayData;
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const primaryMed = stockData.medications?.[0] || {
    name: 'Paracetamol',
    stock: { currentQuantity: 12, lowStockThreshold: 5 }
  };
  const stockQty = primaryMed.stock?.currentQuantity ?? 0;
  const stockRatio = Math.min(100, Math.max(10, (stockQty / 30) * 100));

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-3xl bg-blue-100/70" />
        <div className="h-5 w-36 bg-slate-200 rounded-lg" />
        <div className="h-20 bg-white rounded-2xl border border-slate-100" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-24 bg-white rounded-2xl border border-slate-100" />
          <div className="h-24 bg-white rounded-2xl border border-slate-100" />
          <div className="h-24 bg-white rounded-2xl border border-slate-100" />
          <div className="h-24 bg-white rounded-2xl border border-slate-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Greeting Hero Banner (Sample Match) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-100 via-blue-150 to-blue-200 p-5 sm:p-7 border border-blue-200/50 shadow-xs flex items-center justify-between">
        <div className="space-y-1 z-10">
          <h1 className="text-2xl sm:text-3xl font-black text-[#172554] tracking-tight">
            Hello, {user?.name?.split(' ')[0] || 'Friend'}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
            Stay on track with your medications
          </p>
        </div>

        {/* 3D Calendar/Clock Illustration */}
        <div className="relative shrink-0 ml-3 hidden xs:flex items-center justify-center">
          <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl bg-white/95 backdrop-blur-md shadow-lg shadow-blue-500/10 border border-white flex flex-col items-center justify-center p-2 transform rotate-2 hover:rotate-0 transition-transform">
            <div className="w-full bg-[#2563EB] h-3 rounded-t-lg -mt-1.5 mb-1 flex items-center justify-around px-2">
              <span className="w-1 h-1 rounded-full bg-white/80" />
              <span className="w-1 h-1 rounded-full bg-white/80" />
            </div>
            <div className="grid grid-cols-3 gap-1 w-full my-auto px-1">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-1.5 rounded-xs bg-blue-100" />
              ))}
            </div>
            <div className="mt-auto self-end -mr-1 -mb-1 bg-[#2563EB] text-white rounded-full p-1 shadow-xs">
              <Clock className="w-3 h-3" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Today's Schedule Section (Sample Match) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base sm:text-lg font-extrabold text-[#172554] tracking-tight">
            Today's Schedule
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {todayFormatted}
          </span>
        </div>

        {doses.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white border border-slate-100 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-slate-700">No scheduled doses for today</p>
            <p className="text-[11px] text-slate-400">All caught up or medication schedules need to be set.</p>
            <Link
              to="/medications/new"
              className="inline-block mt-2 px-3.5 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold text-xs shadow-xs hover:bg-blue-700 transition-colors"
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

              return (
                <div
                  key={dose._id || dose.id}
                  className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-100 shadow-xs hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0 border border-blue-100/60">
                      <Pill className="w-5 h-5 sm:w-6 sm:h-6 transform -rotate-45" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-extrabold text-xs sm:text-sm text-[#172554] truncate">
                        {med.name || 'Medicine'} {med.dosageAmount ? `${med.dosageAmount}${med.dosageUnit || 'mg'}` : ''}
                      </h4>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        {med.foodTiming === 'before_food' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-extrabold border border-emerald-200">
                            🥗 BEFORE FOOD
                          </span>
                        )}
                        {med.foodTiming === 'after_food' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-extrabold border border-amber-200">
                            🍲 AFTER FOOD
                          </span>
                        )}
                        {med.instructions && (
                          <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                            {med.instructions}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-700">
                      {timeString}
                    </span>

                    {/* Action Button / Badges */}
                    {isTaken ? (
                      <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-bold border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Taken
                      </span>
                    ) : isMissed ? (
                      <button
                        onClick={() => handleTakeDose(dose._id || dose.id)}
                        disabled={confirmingId === (dose._id || dose.id)}
                        className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all flex items-center gap-1"
                      >
                        {confirmingId === (dose._id || dose.id) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          'Mark Taken'
                        )}
                      </button>
                    ) : isPending ? (
                      <button
                        onClick={() => handleTakeDose(dose._id || dose.id)}
                        disabled={confirmingId === (dose._id || dose.id)}
                        className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1 active:scale-95"
                      >
                        {confirmingId === (dose._id || dose.id) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          'Mark Taken'
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-[11px] sm:text-xs font-semibold">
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
        <Link
          to="/medications"
          className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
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
          className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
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
          className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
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
          className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 hover:shadow-md transition-all flex flex-col items-center justify-center text-center group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Users className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-[#172554] leading-snug">
            Caregiver Access
          </span>
        </Link>
      </div>

      {/* 4. Yesterday Status Alert Card (Dynamic Real Status) */}
      <div
        className={`p-3.5 px-4 rounded-2xl border flex items-center gap-2.5 shadow-2xs ${
          yesterdayStatus.state === 'all_taken'
            ? 'bg-[#E8F8F0] border-[#A7F3D0] text-[#065F46]'
            : yesterdayStatus.state === 'missed'
            ? 'bg-amber-50 border-amber-200 text-amber-800'
            : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}
      >
        <div
          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
            yesterdayStatus.state === 'all_taken'
              ? 'bg-[#10B981] text-white'
              : yesterdayStatus.state === 'missed'
              ? 'bg-amber-500 text-white'
              : 'bg-slate-300 text-slate-600'
          }`}
        >
          {yesterdayStatus.state === 'missed' ? (
            <AlertCircle className="w-3.5 h-3.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
        </div>
        <span className="text-xs font-bold">
          {yesterdayStatus.message}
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
              className={`h-full rounded-full transition-all duration-500 ${
                stockQty <= (primaryMed.stock?.lowStockThreshold || 5)
                  ? 'bg-rose-500'
                  : 'bg-[#10B981]'
              }`}
              style={{ width: `${stockRatio}%` }}
            />
          </div>
        </Link>
      </div>
    </div>
  );
};
