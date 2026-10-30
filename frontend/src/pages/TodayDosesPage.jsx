import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Pill,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Info
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';

export const TodayDosesPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();
  const [data, setData] = useState({ doses: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  const fetchTodayDoses = async () => {
    try {
      setLoading(true);
      const query = selectedPatientId ? `?patientId=${selectedPatientId}` : '';
      const res = await apiClient(`/doses/today${query}`);
      setData(res.data || { doses: [], summary: {} });
    } catch (err) {
      showToast('Error loading today doses: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayDoses();
  }, [selectedPatientId]);

  const handleTakeDose = async (doseId) => {
    try {
      setConfirmingId(doseId);
      await apiClient(`/doses/${doseId}/take`, { method: 'POST' });
      showToast('Dose confirmed as taken! Inventory updated.', 'success');
      fetchTodayDoses();
    } catch (err) {
      showToast('Failed to record dose: ' + err.message, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleGenerate = async () => {
    try {
      setLoading(true);
      const res = await apiClient('/doses/generate', { method: 'POST' });
      showToast(res.message || 'Doses generated successfully', 'success');
      fetchTodayDoses();
    } catch (err) {
      showToast('Failed to generate doses: ' + err.message, 'error');
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Retrieving today's dose schedule..." />;
  }

  const { doses = [], summary = {} } = data;
  const todayDateString = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 mb-1">
            <Clock className="w-3.5 h-3.5" />
            {todayDateString}
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Today's Dose Tracker</h1>
          <p className="text-sm text-slate-500">
            Confirm your medication as you take each dose to keep inventory and caregivers updated
          </p>
        </div>

        <button
          onClick={handleGenerate}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh & Sync Doses
        </button>
      </div>

      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {/* Daily Completion Progress Banner */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Daily Progress
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 mt-1">
              {summary.taken || 0} of {summary.total || 0} doses completed
            </h3>
          </div>
          <div className="text-right">
            <span className="text-3xl font-black text-brand-600">
              {summary.completionPercentage || 0}%
            </span>
          </div>
        </div>

        <div className="mt-4 w-full bg-slate-100 h-3 rounded-full overflow-hidden">
          <div
            className="bg-brand-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${summary.completionPercentage || 0}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 pt-4 border-t border-slate-100 text-center">
          <div>
            <p className="text-lg font-black text-emerald-600">{summary.taken || 0}</p>
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Taken</p>
          </div>
          <div>
            <p className="text-lg font-black text-amber-600">{summary.pending || 0}</p>
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Pending</p>
          </div>
          <div>
            <p className="text-lg font-black text-rose-600">{summary.missed || 0}</p>
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Missed</p>
          </div>
          <div>
            <p className="text-lg font-black text-blue-600">{summary.upcoming || 0}</p>
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Upcoming</p>
          </div>
        </div>
      </div>

      {/* Doses Timeline List */}
      {doses.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No doses scheduled today"
          description="You don't have any medication scheduled for today. Check your active schedules."
        />
      ) : (
        <div className="space-y-3">
          {doses.map((dose) => {
            const isTaken = dose.status === 'taken';
            const isMissed = dose.status === 'missed';
            const isPending = dose.status === 'pending';
            const timeStr = new Date(dose.scheduledTime).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const takenTimeStr = dose.takenAt
              ? new Date(dose.takenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : null;

            return (
              <div
                key={dose._id}
                className={`p-5 rounded-3xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isTaken
                    ? 'bg-white border-slate-100 opacity-90'
                    : isMissed
                    ? 'bg-rose-50/40 border-rose-200'
                    : isPending
                    ? 'bg-amber-50/40 border-amber-200 shadow-sm'
                    : 'bg-white border-slate-100 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      isTaken
                        ? 'bg-emerald-100 text-emerald-700'
                        : isMissed
                        ? 'bg-rose-100 text-rose-700'
                        : isPending
                        ? 'bg-amber-100 text-amber-700 animate-pulse'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Pill className="w-6 h-6" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base text-slate-900">
                        {dose.medicationId?.name}
                      </h3>
                      <Badge variant={dose.status}>{dose.status.toUpperCase()}</Badge>
                    </div>

                    <p className="text-xs text-slate-500 mt-1">
                      {dose.medicationId?.dosageAmount} {dose.medicationId?.dosageUnit} (
                      <span className="capitalize">{dose.medicationId?.form}</span>) • Scheduled for{' '}
                      <span className="font-bold text-slate-800">{timeStr}</span>
                    </p>

                    {dose.medicationId?.instructions && (
                      <p className="text-xs text-slate-600 mt-1">
                        Instructions: {dose.medicationId?.instructions}
                      </p>
                    )}

                    {isTaken && takenTimeStr && (
                      <p className="text-[11px] font-semibold text-emerald-700 mt-1">
                        ✓ Confirmed taken at {takenTimeStr}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  {isTaken ? (
                    <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      Dose Confirmed
                    </div>
                  ) : (
                    <button
                      onClick={() => handleTakeDose(dose._id)}
                      disabled={confirmingId === dose._id}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md shadow-brand-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Mark Dose Taken
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
