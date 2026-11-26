import React, { useState, useEffect } from 'react';
import {
  PackageCheck,
  Plus,
  AlertTriangle,
  History,
  CheckCircle2,
  Calendar,
  Save,
  Pill,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';
import { formatDisplayDate } from '../utils/dateUtils';

export const StockManagementPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();
  const [stockData, setStockData] = useState({ medications: [], lowStockCount: 0 });
  const [refillHistory, setRefillHistory] = useState({ history: [], pagination: {} });
  const [loading, setLoading] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  // Refill modal
  const [modalOpen, setModalOpen] = useState(false);
  const [refillMedId, setRefillMedId] = useState('');
  const [quantityAdded, setQuantityAdded] = useState(30);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);

  const fetchData = async () => {
    try {
      setLoading(true);
      const query = selectedPatientId ? `?patientId=${selectedPatientId}` : '';
      const refillQuery = selectedPatientId
        ? `?page=${page}&limit=10&patientId=${selectedPatientId}`
        : `?page=${page}&limit=10`;
      const [overviewRes, refillsRes] = await Promise.all([
        apiClient(`/stock/overview${query}`),
        apiClient(`/stock/refills${refillQuery}`),
      ]);
      setStockData(overviewRes.data || { medications: [], lowStockCount: 0 });
      setRefillHistory(refillsRes.data || { history: [], pagination: {} });
      if (overviewRes.data?.medications?.length > 0 && !refillMedId) {
        setRefillMedId(overviewRes.data.medications[0]._id);
      }
    } catch (err) {
      showToast('Error loading stock inventory: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, selectedPatientId]);

  const handleAddRefill = async (e) => {
    e.preventDefault();
    if (!refillMedId || quantityAdded <= 0) {
      showToast('Please provide valid refill quantity', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await apiClient('/stock/refill', {
        method: 'POST',
        body: JSON.stringify({
          medicationId: refillMedId,
          quantityAdded: Number(quantityAdded),
          notes,
          patientId: selectedPatientId || undefined,
        }),
      });

      showToast(`Added ${quantityAdded} units to inventory!`, 'success');
      setModalOpen(false);
      setNotes('');
      fetchData();
    } catch (err) {
      showToast('Refill failed: ' + err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !stockData.medications?.length) {
    return <LoadingSpinner fullPage label="Loading stock & refills inventory..." />;
  }

  const { medications = [], lowStockCount = 0 } = stockData;
  const { history = [], pagination = {} } = refillHistory;

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#172554] tracking-tight">Stock & Refill Management</h1>
          <p className="text-sm text-slate-500">
            Monitor current pill counts, set threshold warnings, and record pharmacy pickups
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          disabled={medications.length === 0}
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Record Refill
        </button>
      </div>

      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {/* Low Stock Warning Banner if any */}
      {lowStockCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-amber-800">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-xs font-semibold">
              <span className="font-bold">{lowStockCount} medication(s)</span> are currently below
              their refill thresholds. Restock soon to prevent missed doses!
            </p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
          >
            Refill Now
          </button>
        </div>
      )}

      {/* Medication Stock Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {medications.map((med) => {
          const isLow = med.stock?.currentQuantity <= med.stock?.lowStockThreshold;
          const ratio = Math.min(
            100,
            Math.round((med.stock?.currentQuantity / (med.stock?.lowStockThreshold * 3 || 30)) * 100)
          );

          return (
            <div
              key={med._id}
              className={`p-6 rounded-3xl bg-white border transition-all flex flex-col justify-between ${
                isLow ? 'border-orange-200 shadow-sm' : 'border-slate-100 shadow-sm'
              }`}
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-[#172554]">{med.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {med.dosageAmount} {med.dosageUnit} • <span className="capitalize">{med.form}</span>
                    </p>
                  </div>
                  {isLow ? (
                    <Badge variant="lowStock">LOW STOCK</Badge>
                  ) : (
                    <Badge variant="taken">IN STOCK</Badge>
                  )}
                </div>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-black text-[#172554]">
                      {med.stock?.currentQuantity || 0}
                    </span>
                    <span className="text-xs text-slate-400">
                      Threshold: {med.stock?.lowStockThreshold || 0}
                    </span>
                  </div>

                  {/* Stock bar */}
                  <div className="mt-2 w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isLow ? 'bg-orange-500' : 'bg-[#2563EB]'
                      }`}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    Consumed per confirmed dose:{' '}
                    <span className="font-bold text-slate-800">
                      {med.stock?.quantityPerDose || 1} units
                    </span>
                  </p>

                  <p className="text-[11px] text-slate-400 mt-1">
                    Last stock update:{' '}
                    {med.stock?.lastStockUpdate
                      ? formatDisplayDate(med.stock.lastStockUpdate)
                      : 'Never'}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  onClick={() => {
                    setRefillMedId(med._id);
                    setModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-brand-50 text-slate-700 hover:text-brand-700 text-xs font-bold transition-colors"
                >
                  + Add Refill
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Refill History Table */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
        <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
          <History className="w-4 h-4 text-brand-600" />
          Refill History Logs
        </h3>

        {history.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">No refill history recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Medication</th>
                  <th className="py-3 px-3">Quantity Added</th>
                  <th className="py-3 px-3">Stock Change</th>
                  <th className="py-3 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {history.map((record) => (
                  <tr key={record._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-700">
                      {formatDisplayDate(record.refillDate)}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-800">
                      {record.medicationId?.name}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-emerald-600">
                      +{record.quantityAdded}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {record.previousQuantity} → {record.newQuantity}
                    </td>
                    <td className="py-3 px-3 text-slate-600 italic">
                      {record.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500">
            <span>
              Page {pagination.page} of {pagination.pages}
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

      {/* Refill Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Pharmacy Refill"
      >
        <form onSubmit={handleAddRefill} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Select Medication *
            </label>
            <select
              required
              value={refillMedId}
              onChange={(e) => setRefillMedId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 bg-white"
            >
              {medications.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} (Current: {m.stock?.currentQuantity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Quantity Added *
            </label>
            <input
              type="number"
              required
              min="1"
              value={quantityAdded}
              onChange={(e) => setQuantityAdded(Number(e.target.value))}
              placeholder="30"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Refill Notes (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. 30-day supply from Walgreens pharmacy"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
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
              Confirm Refill
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
