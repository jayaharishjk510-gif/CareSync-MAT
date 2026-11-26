import React, { useState, useEffect } from 'react';
import {
  LineChart as LineChartIcon,
  Calendar,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Filter,
  ChevronLeft,
  ChevronRight,
  Flame
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from 'recharts';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';
import { formatDisplayDate } from '../utils/dateUtils';

export const DoseHistoryPage = () => {
  const { isCaregiver } = useAuth();
  const { showToast } = useNotification();
  const [historyData, setHistoryData] = useState({ doses: [], pagination: {} });
  const [adherenceStats, setAdherenceStats] = useState({ summary: {}, chartData: [] });
  const [loading, setLoading] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [daysFilter, setDaysFilter] = useState(14);
  const [page, setPage] = useState(1);

  const fetchData = async () => {
    try {
      setLoading(true);
      const patientQuery = selectedPatientId ? `&patientId=${selectedPatientId}` : '';
      const [histRes, statsRes] = await Promise.all([
        apiClient(`/doses/history?page=${page}&limit=10${statusFilter ? `&status=${statusFilter}` : ''}${patientQuery}`),
        apiClient(`/adherence/stats?days=${daysFilter}${selectedPatientId ? `&patientId=${selectedPatientId}` : ''}`),
      ]);
      setHistoryData(histRes.data || { doses: [], pagination: {} });
      setAdherenceStats(statsRes.data || { summary: {}, chartData: [] });
    } catch (err) {
      showToast('Error loading history: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, statusFilter, daysFilter, selectedPatientId]);

  if (loading && !historyData.doses?.length) {
    return <LoadingSpinner fullPage label="Calculating adherence analytics..." />;
  }

  const { summary = {}, chartData = [] } = adherenceStats;
  const { doses = [], pagination = {} } = historyData;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Dose History & Adherence</h1>
        <p className="text-sm text-slate-500">
          Monitor your consistency, streak milestones, and past dose records
        </p>
      </div>

      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {/* Adherence Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Adherence Rate
            </span>
            <p className="mt-2 text-3xl font-black text-brand-600">
              {summary.adherenceRate ?? 100}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.takenDoses || 0} taken • {summary.missedDoses || 0} missed
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-brand-600 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Consistency Streak
            </span>
            <p className="mt-2 text-3xl font-black text-amber-500 flex items-center gap-1.5">
              <Flame className="w-7 h-7 fill-amber-500 text-amber-500" />
              {summary.streakDays || 0} Days
            </p>
            <p className="mt-1 text-xs text-slate-500">Consecutive days without missed doses</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Evaluated Range
            </span>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {daysFilter} Days
            </p>
            <div className="mt-1 flex gap-1">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => setDaysFilter(d)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${daysFilter === d ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Recharts Chart: Daily Adherence */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">Daily Medication Adherence</h3>
            <p className="text-xs text-slate-500">Taken vs missed doses over the past {daysFilter} days</p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="date"
                tickLine={false}
                stroke="#94a3b8"
                fontSize={11}
                tickFormatter={(val) => val.slice(5)}
              />
              <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="taken" name="Taken" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="missed" name="Missed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* History Log Table */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h3 className="font-extrabold text-base text-slate-900">Dose Logs</h3>

          {/* Status filter buttons */}
          <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl">
            {['', 'taken', 'missed', 'pending'].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setStatusFilter(s);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${statusFilter === s
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {s || 'All'}
              </button>
            ))}
          </div>
        </div>

        {doses.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No dose logs match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-3">Medication</th>
                  <th className="py-3 px-3">Scheduled Time</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Confirmation Time</th>
                  <th className="py-3 px-3">Confirmed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {doses.map((dose) => (
                  <tr key={dose._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-800">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{dose.medicationId?.name}</span>
                        {dose.medicationId?.foodTiming === 'before_food' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Before Food
                          </span>
                        )}
                        {dose.medicationId?.foodTiming === 'after_food' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                            After Food
                          </span>
                        )}
                      </div>
                      <span className="block text-[11px] font-normal text-slate-400">
                        {dose.medicationId?.dosageAmount} {dose.medicationId?.dosageUnit}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {formatDisplayDate(dose.scheduledTime)}{' '}
                      at{' '}
                      {new Date(dose.scheduledTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={dose.status}>{dose.status.toUpperCase()}</Badge>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {dose.takenAt
                        ? new Date(dose.takenAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {dose.confirmedBy?.name || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500">
            <span>
              Page {pagination.page} of {pagination.pages} ({pagination.total} total logs)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
