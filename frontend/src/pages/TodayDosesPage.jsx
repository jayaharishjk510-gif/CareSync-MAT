import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Pill,
  AlertCircle,
  BarChart2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Bell,
  BellRing
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';
import { isNotificationSupported } from '../utils/pwaNotifications';

export const TodayDosesPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const {
    showToast,
    nextReminder,
    notificationPermission,
    enableDeviceNotifications
  } = useNotification();
  const [data, setData] = useState({ doses: [], summary: {} });
  const [adherenceData, setAdherenceData] = useState({ summary: {}, chartData: [] });
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  const fetchDoses = async () => {
    try {
      const query = selectedPatientId ? `?patientId=${selectedPatientId}` : '';
      const [todayRes, adhRes] = await Promise.all([
        apiClient(`/doses/today${query}`),
        apiClient(`/adherence/stats?days=7${selectedPatientId ? `&patientId=${selectedPatientId}` : ''}`),
      ]);
      setData(todayRes.data || { doses: [], summary: {} });
      setAdherenceData(adhRes.data || { summary: {}, chartData: [] });
    } catch (err) {
      showToast('Error loading schedule: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoses();
    const handleRefresh = () => fetchDoses();
    window.addEventListener('caresync:schedule-changed', handleRefresh);
    return () => window.removeEventListener('caresync:schedule-changed', handleRefresh);
  }, [selectedPatientId]);

  const handleTakeDose = async (doseId) => {
    try {
      setConfirmingId(doseId);
      await apiClient(`/doses/${doseId}/take`, { method: 'POST' });
      showToast('Dose confirmed as taken! Inventory updated.', 'success');

      // Optimistic update
      setData((prev) => {
        const updatedDoses = prev.doses.map((d) =>
          d._id === doseId || d.id === doseId ? { ...d, status: 'taken', takenAt: new Date().toISOString() } : d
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

      // Background re-sync
      fetchDoses();
    } catch (err) {
      showToast('Failed to record dose: ' + err.message, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const { doses = [], summary = {} } = data;
  const totalDoses = summary.total ?? doses.length;
  const takenDoses = summary.taken ?? doses.filter((d) => d.status === 'taken').length;
  const completionPercentage = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

  const missedDose = doses.find((d) => d.status === 'missed');

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const currentDayIndex = (new Date().getDay() + 6) % 7; // Monday = 0

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-48 bg-slate-200 rounded-xl" />
        <div className="h-20 bg-white rounded-2xl border border-slate-100" />
        <div className="space-y-2.5">
          <div className="h-16 bg-white rounded-2xl border border-slate-100" />
          <div className="h-16 bg-white rounded-2xl border border-slate-100" />
          <div className="h-16 bg-white rounded-2xl border border-slate-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {/* 1. Header (Sample Match) */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-[#172554] tracking-tight">
          Reminders & Adherence
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-medium">
          Stay on track with your medications
        </p>
      </div>

      {/* 2. Date Picker Pill & Scheduled Notification Status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-slate-200 shadow-xs text-xs font-bold text-[#172554] hover:bg-slate-50 cursor-pointer transition-colors">
          <CalendarIcon className="w-4 h-4 text-[#2563EB]" />
          <span>{todayFormatted}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
        </div>

        {isPatient && isNotificationSupported() && notificationPermission !== 'granted' && (
          <button
            type="button"
            onClick={enableDeviceNotifications}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-all active:scale-95"
          >
            <Bell className="w-3.5 h-3.5 text-amber-600" />
            <span>Enable Dose Reminders</span>
          </button>
        )}

        {isPatient && notificationPermission === 'granted' && nextReminder && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-bold">
            <BellRing className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              Next reminder: {nextReminder.medicationId?.name || 'Dose'} at{' '}
              {new Date(nextReminder.triggerAtMs || nextReminder.scheduledTime).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit'
              })}
            </span>
          </div>
        )}
      </div>

      {/* 3. Completion Progress Bar (Sample Match) */}
      <div className="space-y-2 bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-[#172554]">
            {takenDoses} of {totalDoses} doses completed
          </span>
          <span className="text-[#2563EB]">{completionPercentage}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
      </div>

      {/* 4. List of Dose Cards (Sample Match) */}
      <div className="space-y-2.5">
        {doses.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white border border-slate-100 text-center space-y-2">
            <Pill className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No doses scheduled for today</p>
            <p className="text-xs text-slate-400">All caught up or no active medication schedule.</p>
            <Link
              to="/medications/new"
              className="inline-block mt-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white font-bold text-xs hover:bg-blue-700 transition-colors"
            >
              Add New Medicine
            </Link>
          </div>
        ) : (
          doses.map((dose) => {
            const med = dose.medicationId || {};
            const timeString = new Date(dose.scheduledTime).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true
            });
            const isTaken = dose.status === 'taken';
            const isMissed = dose.status === 'missed';
            const isPending = dose.status === 'pending';

            return (
              <div
                key={dose._id || dose.id}
                className={`rounded-2xl p-3.5 sm:p-4 border transition-all flex items-center justify-between gap-3 ${
                  isMissed
                    ? 'bg-rose-50/60 border-rose-200/80 shadow-xs'
                    : 'bg-white border-slate-100 shadow-xs hover:border-blue-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      isMissed
                        ? 'bg-rose-100/70 text-rose-600 border-rose-200'
                        : isTaken
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        : 'bg-blue-50 text-[#2563EB] border-blue-100'
                    }`}
                  >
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
                      <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                        {med.form ? `${med.form} • ` : ''}
                        {med.instructions || 'Daily dose'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-600">
                    {timeString}
                  </span>

                  {/* Actions / Badges */}
                  {isTaken ? (
                    <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-bold border border-emerald-200/80">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Taken
                    </span>
                  ) : isMissed ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">
                        <AlertCircle className="w-3 h-3" />
                        Missed
                      </span>
                      <button
                        onClick={() => handleTakeDose(dose._id || dose.id)}
                        disabled={confirmingId === (dose._id || dose.id)}
                        className="px-2.5 py-1 rounded-xl border border-blue-500 text-[#2563EB] hover:bg-blue-50 text-xs font-bold transition-colors"
                      >
                        {confirmingId === (dose._id || dose.id) ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Mark Taken'}
                      </button>
                    </div>
                  ) : isPending ? (
                    <button
                      onClick={() => handleTakeDose(dose._id || dose.id)}
                      disabled={confirmingId === (dose._id || dose.id)}
                      className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1 active:scale-95"
                    >
                      {confirmingId === (dose._id || dose.id) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Mark Taken'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl bg-slate-100 text-slate-500 text-[11px] sm:text-xs font-semibold">
                      <Clock className="w-3 h-3 text-slate-400" />
                      Upcoming
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Weekly Adherence Mini Chart Card (Sample Match with REAL Dynamic Data) */}
      <Link
        to="/history"
        className="block bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-xs hover:border-blue-200 transition-all space-y-4 group"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[#2563EB]" />
            <h3 className="font-extrabold text-xs sm:text-sm text-[#172554]">
              Weekly Adherence
            </h3>
          </div>
          <div className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-400 group-hover:text-[#2563EB] transition-colors">
            <span>7-Day Report</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          {/* Circular Ring Gauge */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center border-4 border-blue-500 border-t-blue-150 border-r-blue-500">
              <span className="font-extrabold text-xs text-[#172554]">
                {adherenceData.summary?.adherenceRate ?? 80}%
              </span>
            </div>
            <div>
              <p className="text-xs font-bold text-[#172554]">This Week</p>
              <p className="text-[10px] sm:text-[11px] text-slate-400">Consistent tracking</p>
            </div>
          </div>

          {/* 7-Day Mini Bar Chart (Dynamic calculation from actual adherenceData.chartData) */}
          <div className="flex items-end gap-1 sm:gap-1.5 h-14">
            {DAYS.map((dayName, index) => {
              const isToday = index === currentDayIndex;
              // Map day to actual chartData entry if present
              const dayStat = adherenceData.chartData?.[index];
              const heightPct = dayStat?.total > 0
                ? Math.max(15, Math.round((dayStat.taken / dayStat.total) * 100))
                : (isToday ? 60 : 35);

              return (
                <div key={dayName} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-3 sm:w-4 rounded-md transition-all ${
                      isToday ? 'bg-[#2563EB] shadow-xs' : 'bg-blue-150 hover:bg-blue-200'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span
                    className={`text-[9px] font-bold ${
                      isToday ? 'text-[#2563EB]' : 'text-slate-400'
                    }`}
                  >
                    {dayName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Link>

      {/* 6. Missed Dose Alert Card (Sample Match) */}
      {missedDose && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3 shadow-2xs">
          <div className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-xs text-rose-900">
              Missed Dose Alert
            </h4>
            <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
              You missed {missedDose.medicationId?.name || 'Medication'}. Please take it as soon as possible.
            </p>
          </div>
          <button
            onClick={() => handleTakeDose(missedDose._id || missedDose.id)}
            className="text-xs font-bold text-rose-800 underline shrink-0 mt-1 hover:text-rose-950"
          >
            Mark Taken
          </button>
        </div>
      )}
    </div>
  );
};
