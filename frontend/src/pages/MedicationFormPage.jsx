import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Pill, ArrowLeft, Save, Loader2, PackageCheck } from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const MedicationFormPage = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    dosageAmount: 500,
    dosageUnit: 'mg',
    form: 'tablet',
    instructions: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    prescribingDoctor: '',
    currentQuantity: 30,
    quantityPerDose: 1,
    lowStockThreshold: 7,
  });

  useEffect(() => {
    if (isEditMode) {
      const fetchMed = async () => {
        try {
          setLoading(true);
          const res = await apiClient(`/medications/${id}`);
          const m = res.data;
          setFormData({
            name: m.name,
            dosageAmount: m.dosageAmount,
            dosageUnit: m.dosageUnit,
            form: m.form,
            instructions: m.instructions || '',
            startDate: m.startDate ? m.startDate.split('T')[0] : '',
            endDate: m.endDate ? m.endDate.split('T')[0] : '',
            prescribingDoctor: m.prescribingDoctor || '',
            currentQuantity: m.stock?.currentQuantity ?? 30,
            quantityPerDose: m.stock?.quantityPerDose ?? 1,
            lowStockThreshold: m.stock?.lowStockThreshold ?? 5,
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
        name === 'lowStockThreshold'
          ? Number(value)
          : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        dosageAmount: formData.dosageAmount,
        dosageUnit: formData.dosageUnit,
        form: formData.form,
        instructions: formData.instructions,
        startDate: formData.startDate,
        endDate: formData.endDate || null,
        prescribingDoctor: formData.prescribingDoctor,
        stock: {
          currentQuantity: formData.currentQuantity,
          quantityPerDose: formData.quantityPerDose,
          lowStockThreshold: formData.lowStockThreshold,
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
        showToast('Medication created successfully', 'success');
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
                placeholder="e.g. Take with morning food, avoid grapefruit"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
              />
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
