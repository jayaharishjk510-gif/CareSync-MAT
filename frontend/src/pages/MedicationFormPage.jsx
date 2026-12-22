import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Pill, ArrowLeft, Save, Loader2, PackageCheck, Clock, Plus, Trash2, Check } from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { toIsoDateString } from '../utils/dateUtils';
import { getNotificationPermission, requestNotificationPermission } from '../utils/pwaNotifications';

export const ROUTINE_SLOTS = [
  { id: 'morning', label: 'Morning', defaultTime: '08:00', icon: '🌅', desc: '08:00 AM' },
  { id: 'afternoon', label: 'Afternoon', defaultTime: '13:00', icon: '☀️', desc: '01:00 PM' },
  { id: 'evening', label: 'Evening', defaultTime: '18:00', icon: '🌇', desc: '06:00 PM' },
  { id: 'night', label: 'Night', defaultTime: '21:00', icon: '🌙', desc: '09:00 PM' },
];

export const MedicationFormPage = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [timingMode, setTimingMode] = useState('slots'); // 'slots' | 'exact'
  const [selectedSlots, setSelectedSlots] = useState(['morning']);

  const [formData, setFormData] = useState({
    name: '',
    dosageAmount: 500,
    dosageUnit: 'mg',
    form: 'tablet',
    instructions: '',
    foodTiming: 'before_food', // 'before_food' | 'after_food' | 'anytime'
    startDate: toIsoDateString(new Date()),
    endDate: '',
    prescribingDoctor: '',
    currentQuantity: 30,
    quantityPerDose: 1,
    lowStockThreshold: 7,
    timesOfDay: ['08:00'],
    newTimeInput: '12:00',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    gracePeriodMinutes: 60,
  });

  const weekDayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  useEffect(() => {
    if (isEditMode) {
      const fetchMed = async () => {
        try {
          setLoading(true);
          const [res, schedRes] = await Promise.all([
            apiClient(`/medications/${id}`),
            apiClient(`/schedules?medicationId=${id}`).catch(() => ({ data: [] }))
          ]);
          const m = res.data;
          const existingSched = schedRes.data?.[0];

          const medFoodTiming = m.foodTiming || (m.instructions?.toLowerCase().includes('before food') ? 'before_food' : m.instructions?.toLowerCase().includes('after food') ? 'after_food' : 'before_food');
          const schedTimes = existingSched?.timesOfDay || ['08:00'];
          const matched = ROUTINE_SLOTS.filter((s) => schedTimes.includes(s.defaultTime)).map((s) => s.id);

          if (existingSched?.timingMode === 'exact') {
            setTimingMode('exact');
            setSelectedSlots(matched.length ? matched : ['morning']);
          } else if (existingSched?.timingMode === 'slots' || (matched.length > 0 && matched.length === schedTimes.length)) {
            setTimingMode('slots');
            setSelectedSlots(existingSched?.timingSlots?.length ? existingSched.timingSlots : matched);
          } else {
            setTimingMode('exact');
            setSelectedSlots(matched.length ? matched : ['morning']);
          }

          setFormData({
            name: m.name,
            dosageAmount: m.dosageAmount,
            dosageUnit: m.dosageUnit,
            form: m.form,
            instructions: m.instructions || '',
            foodTiming: medFoodTiming,
            startDate: m.startDate ? m.startDate.split('T')[0] : '',
            endDate: m.endDate ? m.endDate.split('T')[0] : '',
            prescribingDoctor: m.prescribingDoctor || '',
            currentQuantity: m.stock?.currentQuantity ?? 30,
            quantityPerDose: m.stock?.quantityPerDose ?? 1,
            lowStockThreshold: m.stock?.lowStockThreshold ?? 5,
            timesOfDay: schedTimes,
            newTimeInput: '12:00',
            daysOfWeek: existingSched?.daysOfWeek || [0, 1, 2, 3, 4, 5, 6],
            gracePeriodMinutes: existingSched?.gracePeriodMinutes || 60,
          });
        } catch (err) {
          setError(err.message || 'Failed to fetch medication details.');
        } finally {
          setLoading(false);
        }
      };
      fetchMed();
    }
  }, [id, isEditMode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === 'dosageAmount' ||
        name === 'currentQuantity' ||
        name === 'quantityPerDose' ||
        name === 'lowStockThreshold' ||
        name === 'gracePeriodMinutes'
          ? Number(value)
          : value,
    }));
  };

  const handleTimingModeSwitch = (newMode) => {
    setTimingMode(newMode);
    if (newMode === 'slots') {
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
        showToast('Please keep at least one routine slot selected.', 'error');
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

  const handlePresetSchedule = (preset) => {
    if (preset === 'once') {
      setFormData((prev) => ({ ...prev, timesOfDay: ['08:00'] }));
    } else if (preset === 'twice') {
      setFormData((prev) => ({ ...prev, timesOfDay: ['08:00', '20:00'] }));
    } else if (preset === 'thrice') {
      setFormData((prev) => ({ ...prev, timesOfDay: ['08:00', '14:00', '20:00'] }));
    }
  };

  const handleAddTime = () => {
    if (!formData.newTimeInput) return;
    if (formData.timesOfDay.includes(formData.newTimeInput)) {
      showToast('This dose time is already added.', 'error');
      return;
    }
    const updated = [...formData.timesOfDay, formData.newTimeInput].sort();
    setFormData((prev) => ({ ...prev, timesOfDay: updated }));
  };

  const handleRemoveTime = (timeToRemove) => {
    if (formData.timesOfDay.length <= 1) {
      showToast('Medication must have at least one dose time.', 'error');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      timesOfDay: prev.timesOfDay.filter((t) => t !== timeToRemove),
    }));
  };

  const toggleDayOfWeek = (dayIndex) => {
    setFormData((prev) => {
      const exists = prev.daysOfWeek.includes(dayIndex);
      const updated = exists
        ? prev.daysOfWeek.filter((d) => d !== dayIndex)
        : [...prev.daysOfWeek, dayIndex].sort();
      if (updated.length === 0) {
        showToast('Please select at least one day per week.', 'error');
        return prev;
      }
      return { ...prev, daysOfWeek: updated };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    // Non-blocking prompt for browser notification permission on genuine user save gesture
    if (typeof window !== 'undefined' && !navigator.webdriver && getNotificationPermission() === 'default') {
      requestNotificationPermission().catch(() => {});
    }

    try {
      const payload = {
        name: formData.name,
        dosageAmount: formData.dosageAmount,
        dosageUnit: formData.dosageUnit,
        form: formData.form,
        instructions: formData.instructions,
        foodTiming: formData.foodTiming,
        startDate: formData.startDate,
        endDate: formData.endDate || null,
        prescribingDoctor: formData.prescribingDoctor,
        stock: {
          currentQuantity: formData.currentQuantity,
          quantityPerDose: formData.quantityPerDose,
          lowStockThreshold: formData.lowStockThreshold,
        },
        schedule: {
          timingMode,
          timingSlots: timingMode === 'slots' ? selectedSlots : [],
          timesOfDay: formData.timesOfDay,
          daysOfWeek: formData.daysOfWeek,
          gracePeriodMinutes: formData.gracePeriodMinutes,
        },
      };

      if (isEditMode) {
        await apiClient(`/medications/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Medication updated successfully', 'success');
      } else {
        await apiClient('/medications', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Medication created and doses generated for today!', 'success');
      }

      navigate('/medications');
    } catch (err) {
      setError(err.message || 'Error saving medication.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Loading medication details..." />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top back navigation */}
      <div className="flex items-center gap-3">
        <Link
          to="/medications"
          className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {isEditMode ? 'Edit Medication' : 'Add New Medication'}
          </h1>
          <p className="text-xs text-slate-500">
            {isEditMode
              ? 'Update dosage, instructions, and stock thresholds'
              : 'Add a new prescription or supplement to track'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Main form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Medication Details Card */}
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2 pb-3 border-b border-slate-100">
            <Pill className="w-4 h-4 text-brand-600" />
            General Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Medicine Name *
              </label>
              <input
                type="text"
                required
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Metformin, Lisinopril, Vitamin D3"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Dosage Amount *
              </label>
              <input
                type="number"
                required
                min="0.1"
                step="any"
                name="dosageAmount"
                value={formData.dosageAmount}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Dosage Unit *
              </label>
              <select
                name="dosageUnit"
                value={formData.dosageUnit}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 bg-white"
              >
                <option value="mg">mg (milligram)</option>
                <option value="g">g (gram)</option>
                <option value="ml">ml (milliliter)</option>
                <option value="mcg">mcg (microgram)</option>
                <option value="tablets">tablet(s)</option>
                <option value="capsules">capsule(s)</option>
                <option value="drops">drops</option>
                <option value="puffs">puffs</option>
                <option value="units">units (IU)</option>
                <option value="other">other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Medicine Form *
              </label>
              <select
                name="form"
                value={formData.form}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 bg-white capitalize"
              >
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injection</option>
                <option value="drops">Drops</option>
                <option value="inhaler">Inhaler</option>
                <option value="patch">Patch</option>
                <option value="cream">Cream</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Prescribing Doctor (optional)
              </label>
              <input
                type="text"
                name="prescribingDoctor"
                value={formData.prescribingDoctor}
                onChange={handleChange}
                placeholder="Dr. Smith, Clinic"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Instructions / Clinical Notes
              </label>
              <input
                type="text"
                name="instructions"
                value={formData.instructions}
                onChange={handleChange}
                placeholder="e.g. Take with warm water, avoid grapefruit"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            {/* Food Requirement: BEFORE FOOD vs AFTER FOOD */}
            <div className="sm:col-span-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Food Requirement (Meal Timing) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({
                    ...prev,
                    foodTiming: prev.foodTiming === 'before_food' ? 'anytime' : 'before_food'
                  }))}
                  className={`p-3.5 rounded-2xl border-2 flex items-center justify-between transition-all ${
                    formData.foodTiming === 'before_food'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-emerald-50/70 border-emerald-200/90 text-emerald-900 hover:bg-emerald-100/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🥗</span>
                    <div className="text-left">
                      <p className="font-extrabold text-sm tracking-wide">BEFORE FOOD</p>
                      <p className={`text-[11px] ${formData.foodTiming === 'before_food' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                        Take 20-30 mins prior to eating
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      formData.foodTiming === 'before_food'
                        ? 'bg-white text-emerald-600'
                        : 'border-2 border-emerald-400 bg-white/50'
                    }`}
                  >
                    {formData.foodTiming === 'before_food' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({
                    ...prev,
                    foodTiming: prev.foodTiming === 'after_food' ? 'anytime' : 'after_food'
                  }))}
                  className={`p-3.5 rounded-2xl border-2 flex items-center justify-between transition-all ${
                    formData.foodTiming === 'after_food'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-md shadow-amber-600/20'
                      : 'bg-amber-50/70 border-amber-200/90 text-amber-900 hover:bg-amber-100/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🍲</span>
                    <div className="text-left">
                      <p className="font-extrabold text-sm tracking-wide">AFTER FOOD</p>
                      <p className={`text-[11px] ${formData.foodTiming === 'after_food' ? 'text-amber-100' : 'text-amber-700'}`}>
                        Take immediately after or with meals
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      formData.foodTiming === 'after_food'
                        ? 'bg-white text-amber-600'
                        : 'border-2 border-amber-400 bg-white/50'
                    }`}
                  >
                    {formData.foodTiming === 'after_food' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                Color-coded indicator: <span className="font-semibold text-emerald-700">Green = Before Food</span> • <span className="font-semibold text-amber-700">Orange = After Food</span>. Tap again to clear if not applicable.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Start Date *
              </label>
              <input
                type="date"
                required
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                End Date (optional)
              </label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Stock & Inventory Card */}
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2 pb-3 border-b border-slate-100">
            <PackageCheck className="w-4 h-4 text-brand-600" />
            Stock & Inventory Settings
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Current Stock (Units)
              </label>
              <input
                type="number"
                min="0"
                name="currentQuantity"
                value={formData.currentQuantity}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Units Per Dose
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                name="quantityPerDose"
                value={formData.quantityPerDose}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Low Stock Threshold
              </label>
              <input
                type="number"
                min="0"
                name="lowStockThreshold"
                value={formData.lowStockThreshold}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
            </div>
          </div>
          <p className="text-xs text-slate-400">
            When inventory drops to or below the low stock threshold, you and designated caregivers
            will receive a reminder alert.
          </p>
        </div>

        {/* Schedule & Dose Times Card */}
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-600" />
              Schedule & Dose Times
            </h2>
            <span className="text-xs text-brand-600 font-semibold bg-brand-50 px-2.5 py-1 rounded-full">
              Generates doses automatically
            </span>
          </div>

          {/* Timing Option Selector: Morning/Afternoon/Evening/Night vs Time Based */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Timing Option *
              </label>
              <span className="text-xs text-slate-400">Choose routine slots or exact clock times</span>
            </div>

            {/* 2 Tabs */}
            <div className="grid grid-cols-2 p-1.5 bg-slate-100 rounded-2xl max-w-md border border-slate-200/80">
              <button
                type="button"
                onClick={() => handleTimingModeSwitch('slots')}
                className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  timingMode === 'slots'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🌅</span>
                <span className="truncate">Morning / Afternoon / Evening / Night</span>
              </button>
              <button
                type="button"
                onClick={() => handleTimingModeSwitch('exact')}
                className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  timingMode === 'exact'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>⏰</span>
                <span className="truncate">Time Based</span>
              </button>
            </div>

            {/* Option A: Routine Slots */}
            {timingMode === 'slots' ? (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ROUTINE_SLOTS.map((slot) => {
                    const isSelected = selectedSlots.includes(slot.id);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => toggleRoutineSlot(slot.id, slot.defaultTime)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/80 text-blue-950 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-2xl">{slot.icon}</span>
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                              isSelected ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>
                        <div>
                          <p className="font-extrabold text-xs sm:text-sm">{slot.label}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{slot.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400">
                  Select one or more periods to automatically schedule daily doses (Morning = 08:00, Afternoon = 13:00, Evening = 18:00, Night = 21:00).
                </p>
              </div>
            ) : (
              /* Option B: Exact Time Based */
              <div className="space-y-4 pt-1">
                {/* Quick Frequency Presets */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Frequency Presets
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handlePresetSchedule('once')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.timesOfDay.length === 1 && formData.timesOfDay[0] === '08:00'
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Once Daily (08:00 AM)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePresetSchedule('twice')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.timesOfDay.length === 2 &&
                        formData.timesOfDay.includes('08:00') &&
                        formData.timesOfDay.includes('20:00')
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Twice Daily (08:00 AM, 08:00 PM)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePresetSchedule('thrice')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.timesOfDay.length === 3 &&
                        formData.timesOfDay.includes('08:00') &&
                        formData.timesOfDay.includes('14:00') &&
                        formData.timesOfDay.includes('20:00')
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      3 Times Daily (08:00, 14:00, 20:00)
                    </button>
                  </div>
                </div>

                {/* Active Dose Times */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Dose Times ({formData.timesOfDay.length})
                  </label>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    {formData.timesOfDay.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-brand-700 border border-blue-200 text-xs font-bold"
                      >
                        <Clock className="w-3.5 h-3.5 text-brand-500" />
                        {t}
                        <button
                          type="button"
                          onClick={() => handleRemoveTime(t)}
                          className="p-0.5 hover:text-rose-600 rounded"
                          title="Remove time"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>

                  {/* Add custom time */}
                  <div className="flex items-center gap-2 max-w-xs">
                    <input
                      type="time"
                      value={formData.newTimeInput}
                      onChange={(e) => setFormData((prev) => ({ ...prev, newTimeInput: e.target.value }))}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleAddTime}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Time
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Days of Week */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Active Days of the Week
            </label>
            <div className="grid grid-cols-7 gap-1.5 sm:max-w-md">
              {weekDayLabels.map((dayLabel, index) => {
                const isSelected = formData.daysOfWeek.includes(index);
                return (
                  <button
                    key={dayLabel}
                    type="button"
                    onClick={() => toggleDayOfWeek(index)}
                    className={`py-2 text-center rounded-xl text-xs font-bold transition-all border ${
                      isSelected
                        ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {dayLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grace Period */}
          <div className="max-w-xs">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Overdue Grace Period (Minutes)
            </label>
            <input
              type="number"
              min="5"
              max="240"
              name="gracePeriodMinutes"
              value={formData.gracePeriodMinutes}
              onChange={handleChange}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 text-slate-800"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Caregiver notification is triggered if dose remains unconfirmed after this duration.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3">
          <Link
            to="/medications"
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md shadow-brand-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Save className="w-4 h-4" />
                {isEditMode ? 'Update Medication' : 'Save Medication'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
