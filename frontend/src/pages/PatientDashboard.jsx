import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Pill,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Package,
  Plus,
  ArrowRight,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const PatientDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(true);
  const [todayData, setTodayData] = useState({ doses: [], summary: {} });
  const [stockData, setStockData] = useState({ lowStockMedications: [] });
  const [adherenceData, setAdherenceData] = useState({ summary: {} });
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [todayRes, stockRes, adherenceRes] = await Promise.all([
        apiClient('/doses/today'),
        apiClient('/stock/overview'),
        apiClient('/adherence/stats?days=7'),
      ]);

      setTodayData(todayRes.data);
      setStockData(stockRes.data);
      setAdherenceData(adherenceRes.data);
    } catch (err) {
      showToast('Error loading dashboard data: ' + err.message, 'error');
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
    return <LoadingSpinner fullPage label="Loading your medication schedule..." />;
  }

  const { doses = [], summary = {} } = todayData;
  const nextDose = doses.find((d) => d.status === 'upcoming' || d.status === 'pending');
  const dueOrOverdueDoses = doses.filter((d) => d.status === 'pending' || d.status === 'missed');

  return (
    <div className="space-y-6">
      {/* Top Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#2563EB] via-blue-600 to-[#1D4ED8] p-6 sm:p-8 text-white shadow-xl shadow-blue-900/10">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-blue-200" />
              Patient Health Portal
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Good day, {user?.name}
            </h1>
            <p className="mt-1 text-blue-100 text-sm max-w-lg">
              Here is your medication adherence summary for today. Keep up the consistent streak!
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/medications/new"
              className="px-4 py-2.5 rounded-xl bg-white text-[#2563EB] hover:bg-blue-50 font-bold text-sm shadow-md transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Medicine
            </Link>
            <Link
              to="/caregivers"
              className="px-4 py-2.5 rounded-xl bg-blue-900/40 hover:bg-blue-900/60 text-white font-semibold text-sm backdrop-blur-md transition-all"
            >
              Manage Caregivers
            </Link>
          </div>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Today's Completion
            </span>
            <div className="p-2 rounded-xl bg-teal-50 text-brand-600">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-black text-slate-900">
            {summary.completionPercentage || 0}%
          </p>
          <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-brand-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${summary.completionPercentage || 0}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {summary.taken || 0} of {summary.total || 0} doses confirmed
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              7-Day Adherence
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-black text-slate-900">
            {adherenceData.summary?.adherenceRate || 100}%
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Current streak: <span className="font-bold text-brand-600">{adherenceData.summary?.streakDays || 0} days</span>
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Due / Overdue
            </span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-black text-rose-600">
            {(summary.pending || 0) + (summary.missed || 0)}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            {summary.missed || 0} missed, {summary.pending || 0} due now
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Low Stock Alert
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-black text-amber-600">
            {stockData.lowStockMedications?.length || 0}
          </p>
          <Link
            to="/stock"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            Manage Refills <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Main Grid: Today's Schedule & Low Stock / Action Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Today's Schedule */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Today's Dose Schedule</h2>
              <p className="text-xs text-slate-500">Confirm doses when taken to keep caregivers informed</p>
            </div>
            <Link
              to="/today"
              className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
            >
              Full schedule <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {doses.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white border border-slate-100 shadow-sm">
              <Pill className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No doses scheduled for today</p>
              <p className="text-xs text-slate-400 mt-1">
                Add a medication and create a daily schedule to start tracking.
              </p>
              <Link
                to="/medications/new"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Medication
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {doses.map((dose) => {
                const isTaken = dose.status === 'taken';
                const isMissed = dose.status === 'missed';
                const isPending = dose.status === 'pending';
                const isUpcoming = dose.status === 'upcoming';
                const timeStr = new Date(dose.scheduledTime).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={dose._id}
                    className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                      isTaken
                        ? 'bg-white border-slate-100 opacity-90'
                        : isMissed
                        ? 'bg-rose-50/50 border-rose-200'
                        : isPending
                        ? 'bg-amber-50/50 border-amber-200 shadow-sm'
                        : 'bg-white border-slate-100 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isTaken
                            ? 'bg-emerald-100 text-emerald-700'
                            : isMissed
                            ? 'bg-rose-100 text-rose-700'
                            : isPending
                            ? 'bg-amber-100 text-amber-700 animate-pulse'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Pill className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900 truncate">
                            {dose.medicationId?.name}
                          </h4>
                          <Badge variant={dose.status}>{dose.status.toUpperCase()}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {dose.medicationId?.dosageAmount} {dose.medicationId?.dosageUnit} •{' '}
                          <span className="font-semibold text-slate-700">{timeStr}</span>
                          {dose.medicationId?.instructions && (
                            <span className="text-slate-400"> — {dose.medicationId?.instructions}</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div>
                      {isTaken ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Confirmed</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleTakeDose(dose._id)}
                          disabled={confirmingId === dose._id}
                          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Taken
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Low Stock Warnings & Quick Links */}
        <div className="space-y-6">
          {/* Low Stock Card */}
          <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-500" />
                Medications Running Low
              </h3>
              <Link to="/stock" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                Refill
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {stockData.lowStockMedications?.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  All medications are well-stocked above thresholds.
                </p>
              ) : (
                stockData.lowStockMedications?.map((m) => (
                  <div
                    key={m._id}
                    className="p-3 rounded-xl bg-orange-50/70 border border-orange-200 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{m.name}</p>
                      <p className="text-[11px] text-orange-700 mt-0.5">
                        Supply: <span className="font-extrabold">{m.stock?.currentQuantity}</span> remaining
                        (Threshold: {m.stock?.lowStockThreshold})
                      </p>
                    </div>
                    <Link
                      to="/stock"
                      className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold shadow-sm"
                    >
                      + Refill
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Connected Caregivers Card */}
          <div className="p-6 rounded-3xl bg-white border border-blue-100/60 shadow-sm">
            <h3 className="font-bold text-sm text-[#172554] flex items-center gap-2 pb-3 border-b border-blue-100/60">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              Family Adherence Protection
            </h3>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed">
              Designated caregivers only receive notifications when doses are missed past their grace
              period or when medicine supplies run low.
            </p>
            <Link
              to="/caregivers"
              className="mt-4 w-full py-2.5 rounded-xl border border-blue-200 hover:bg-blue-50 text-[#172554] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              Configure Caregiver Alerts
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
