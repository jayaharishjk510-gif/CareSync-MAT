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
  Check,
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
import { toIsoDateString } from '../utils/dateUtils';
import { getNotificationPermission, requestNotificationPermission } from '../utils/pwaNotifications';

const ROUTINE_SLOTS = [
  { id: 'morning', label: 'Morning', defaultTime: '08:00', icon: '🌅', desc: '08:00 AM' },
  { id: 'afternoon', label: 'Afternoon', defaultTime: '13:00', icon: '☀️', desc: '01:00 PM' },
  { id: 'evening', label: 'Evening', defaultTime: '18:00', icon: '🌇', desc: '06:00 PM' },
  { id: 'night', label: 'Night', defaultTime: '21:00', icon: '🌙', desc: '09:00 PM' },
];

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

  const [timingMode, setTimingMode] = useState('slots'); // 'slots' | 'exact'
  const [selectedSlots, setSelectedSlots] = useState(['morning']);

  // New schedule form state
  const [formData, setFormData] = useState({
    medicationId: selectedMedFilter || '',
    timesOfDay: ['08:00'],
    newTime: '12:00',
    foodTiming: 'before_food', // 'before_food' | 'after_food' | 'anytime'
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: toIsoDateString(new Date()),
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

  const handleTimingModeSwitch = (mode) => {
    setTimingMode(mode);
    if (mode === 'slots') {
      const matched = ROUTINE_SLOTS.filter((s) => formData.timesOfDay.includes(s.defaultTime)).map((s) => s.id);
      const active = matched.length > 0 ? matched : ['morning'];
      setSelectedSlots(active);
      const times = active.map((slotId) => ROUTINE_SLOTS.find((s) => s.id === slotId)?.defaultTime).sort();
      setFormData((prev) => ({ ...prev, timesOfDay: times }));
    }
  };

  const toggleRoutineSlot = (slotId, defaultTime) => {
    let nextSlots;
    if (selectedSlots.includes(slotId)) {
      if (selectedSlots.length <= 1) {
        showToast('Please select at least one routine slot.', 'error');
        return;
      }
      nextSlots = selectedSlots.filter((s) => s !== slotId);
    } else {
      nextSlots = [...selectedSlots, slotId];
    }
    setSelectedSlots(nextSlots);
    const times = nextSlots.map((id) => ROUTINE_SLOTS.find((s) => s.id === id)?.defaultTime).sort();
    setFormData((prev) => ({ ...prev, timesOfDay: times }));
  };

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

    if (typeof window !== 'undefined' && !navigator.webdriver && getNotificationPermission() === 'default') {
      requestNotificationPermission().catch(() => {});
    }

    try {
      await apiClient('/schedules', {
        method: 'POST',
        body: JSON.stringify({
          medicationId: formData.medicationId,
          timingMode,
          timingSlots: timingMode === 'slots' ? selectedSlots : [],
          timesOfDay: formData.timesOfDay,
          foodTiming: formData.foodTiming,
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

                  {/* Food Timing Badge */}
                  {((schedule.foodTiming || med?.foodTiming) === 'before_food' || (schedule.foodTiming || med?.foodTiming) === 'after_food') && (
                    <div className="mt-2.5">
                      {(schedule.foodTiming || med?.foodTiming) === 'before_food' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-extrabold border border-emerald-200">
                          🥗 BEFORE FOOD
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-extrabold border border-amber-200">
                          🍲 AFTER FOOD
                        </span>
                      )}
                    </div>
                  )}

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

          {/* Food Requirement: BEFORE FOOD vs AFTER FOOD */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Food Requirement *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormData({
                  ...formData,
                  foodTiming: formData.foodTiming === 'before_food' ? 'anytime' : 'before_food'
                })}
                className={`py-2 px-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  formData.foodTiming === 'before_food'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <span>🥗</span>
                <span>BEFORE FOOD</span>
                {formData.foodTiming === 'before_food' && <Check className="w-3.5 h-3.5 ml-auto" />}
              </button>
              <button
                type="button"
                onClick={() => setFormData({
                  ...formData,
                  foodTiming: formData.foodTiming === 'after_food' ? 'anytime' : 'after_food'
                })}
                className={`py-2 px-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  formData.foodTiming === 'after_food'
                    ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                    : 'bg-amber-50/70 border-amber-200 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <span>🍲</span>
                <span>AFTER FOOD</span>
                {formData.foodTiming === 'after_food' && <Check className="w-3.5 h-3.5 ml-auto" />}
              </button>
            </div>
          </div>

          {/* Timing Option: Morning/Afternoon/Evening/Night vs Time Based */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Timing Option *
            </label>
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => handleTimingModeSwitch('slots')}
                className={`py-1.5 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${
                  timingMode === 'slots'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🌅</span>
                <span className="truncate">Morning / Afternoon / Evening / Night</span>
              </button>
              <button
                type="button"
                onClick={() => handleTimingModeSwitch('exact')}
                className={`py-1.5 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${
                  timingMode === 'exact'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>⏰</span>
                <span className="truncate">Time Based</span>
              </button>
            </div>

            {timingMode === 'slots' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {ROUTINE_SLOTS.map((slot) => {
                  const isSelected = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleRoutineSlot(slot.id, slot.defaultTime)}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-950 font-bold'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-lg">{slot.icon}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </div>
                      <p className="text-xs font-bold mt-1">{slot.label}</p>
                      <p className="text-[10px] text-slate-400">{slot.desc}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div>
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
            )}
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
