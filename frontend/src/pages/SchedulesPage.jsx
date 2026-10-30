import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clock,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  Save,
  CheckCircle2,
  X
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Badge } from '../components/common/Badge';
import { useAuth } from '../context/AuthContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';

export const SchedulesPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const [searchParams] = useSearchParams();
  const selectedMedFilter = searchParams.get('medicationId');

  const { showToast } = useNotification();
  const [schedules, setSchedules] = useState([]);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  // New schedule form state
  const [formData, setFormData] = useState({
    medicationId: selectedMedFilter || '',
    timesOfDay: ['08:00'],
    newTime: '12:00',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    gracePeriodMinutes: 60,
    dosageInstructions: '',
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const query = selectedPatientId ? `?patientId=${selectedPatientId}` : '';
      const [schedRes, medsRes] = await Promise.all([
        apiClient(`/schedules${query}`),
        apiClient(`/medications?activeOnly=true${selectedPatientId ? `&patientId=${selectedPatientId}` : ''}`),
      ]);
      setSchedules(schedRes.data || []);
      setMedications(medsRes.data || []);
      if (!formData.medicationId && medsRes.data?.length > 0) {
        setFormData((prev) => ({ ...prev, medicationId: medsRes.data[0]._id }));
      }
    } catch (err) {
      showToast('Error loading schedules: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedPatientId]);

  const handleAddTime = () => {
    if (!formData.newTime) return;
    if (formData.timesOfDay.includes(formData.newTime)) {
      showToast('Time already added to this schedule', 'error');
      return;
    }
    const updated = [...formData.timesOfDay, formData.newTime].sort();
    setFormData((prev) => ({ ...prev, timesOfDay: updated }));
  };

  const handleRemoveTime = (timeToRemove) => {
    if (formData.timesOfDay.length <= 1) {
      showToast('A schedule requires at least one dose time.', 'error');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      timesOfDay: prev.timesOfDay.filter((t) => t !== timeToRemove),
    }));
  };

  const toggleDay = (dayIndex) => {
    setFormData((prev) => {
      const exists = prev.daysOfWeek.includes(dayIndex);
      if (exists) {
        if (prev.daysOfWeek.length <= 1) {
          showToast('Schedule must include at least one day.', 'error');
          return prev;
        }
        return { ...prev, daysOfWeek: prev.daysOfWeek.filter((d) => d !== dayIndex) };
      } else {
        return { ...prev, daysOfWeek: [...prev.daysOfWeek, dayIndex].sort() };
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.medicationId) {
      showToast('Please select a medication', 'error');
      return;
    }
    setSubmitting(true);

    try {
      await apiClient('/schedules', {
        method: 'POST',
        body: JSON.stringify({
          medicationId: formData.medicationId,
          timesOfDay: formData.timesOfDay,
          daysOfWeek: formData.daysOfWeek,
          startDate: formData.startDate,
          endDate: formData.endDate || null,
          gracePeriodMinutes: formData.gracePeriodMinutes,
          dosageInstructions: formData.dosageInstructions,
        }),
      });

      showToast('Schedule created! Doses generated for upcoming days.', 'success');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to create schedule', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (id) => {
    if (!window.confirm('Are you sure you want to deactivate this schedule?')) return;
    try {
      await apiClient(`/schedules/${id}`, { method: 'DELETE' });
      showToast('Schedule deactivated', 'success');
      fetchData();
    } catch (err) {
      showToast('Failed to deactivate schedule: ' + err.message, 'error');
    }
  };

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (loading) {
    return <LoadingSpinner fullPage label="Loading medication schedules..." />;
  }

  const displayedSchedules = selectedMedFilter
    ? schedules.filter((s) => s.medicationId?._id === selectedMedFilter)
    : schedules;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#172554] tracking-tight">Medication Schedules</h1>
          <p className="text-sm text-slate-500">
            {isCaregiver
              ? 'View daily times, active days of week, and overdue grace periods for connected patients'
              : 'Define daily times, active days of week, and overdue grace periods'}
          </p>
        </div>
        {isPatient && (
          <button
            onClick={() => setModalOpen(true)}
            disabled={medications.length === 0}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Create Schedule
          </button>
        )}
      </div>

      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {displayedSchedules.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No schedules configured"
          description={
            medications.length === 0
              ? 'Add a medication before creating a schedule.'
              : 'Create a schedule to automatically generate daily reminders and dose checklists.'
          }
          action={
            medications.length > 0 && (
              <button
                onClick={() => setModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold text-xs"
              >
                Create Schedule
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedSchedules.map((schedule) => {
            const med = schedule.medicationId;

            return (
              <div
                key={schedule._id}
                className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-base text-[#172554]">
                      {med?.name || 'Medication'}
                    </h3>
                    <Badge variant={schedule.isActive ? 'taken' : 'revoked'}>
                      {schedule.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-500 mt-0.5">
                    {med?.dosageAmount} {med?.dosageUnit} • <span className="capitalize">{med?.form}</span>
                  </p>

                  {/* Dose Times Chips */}
                  <div className="mt-4">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Daily Dose Times
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {schedule.timesOfDay.map((time) => (
                        <span
                          key={time}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 text-xs font-bold"
                        >
                          {time}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Active Days */}
                  <div className="mt-4">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Days of the Week
                    </span>
                    <div className="flex gap-1">
                      {DAYS.map((day, idx) => {
                        const isActive = schedule.daysOfWeek.includes(idx);
                        return (
                          <span
                            key={day}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold ${
                              isActive
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {day[0]}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {schedule.dosageInstructions && (
                    <p className="mt-4 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      📝 {schedule.dosageInstructions}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
                    <span>Grace Period:</span>
                    <span className="font-semibold text-slate-800">
                      {schedule.gracePeriodMinutes || 60} mins
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
                  <button
                    onClick={() => handleDeactivate(schedule._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Deactivate Schedule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create Schedule */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Medication Schedule"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Select Medication *
            </label>
            <select
              required
              value={formData.medicationId}
              onChange={(e) => setFormData({ ...formData, medicationId: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 bg-white"
            >
              {medications.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.dosageAmount} {m.dosageUnit} - {m.form})
                </option>
              ))}
            </select>
          </div>

          {/* Dose Times Picker */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Daily Dose Times (24-Hour Format)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="time"
                value={formData.newTime}
                onChange={(e) => setFormData({ ...formData, newTime: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="button"
                onClick={handleAddTime}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800"
              >
                + Add Time
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.timesOfDay.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-50 text-brand-800 border border-brand-200 text-xs font-bold"
                >
                  {t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTime(t)}
                    className="hover:text-rose-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Days of Week */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Days of Week
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map((day, idx) => {
                const selected = formData.daysOfWeek.includes(idx);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`py-2 rounded-xl text-xs font-bold transition-all ${
                      selected
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grace period & dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Overdue Grace Period (Minutes)
              </label>
              <input
                type="number"
                min="5"
                max="1440"
                value={formData.gracePeriodMinutes}
                onChange={(e) =>
                  setFormData({ ...formData, gracePeriodMinutes: Number(e.target.value) })
                }
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                required
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Dosage Instructions (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. 1 tablet with breakfast"
              value={formData.dosageInstructions}
              onChange={(e) => setFormData({ ...formData, dosageInstructions: e.target.value })}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              Save Schedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
