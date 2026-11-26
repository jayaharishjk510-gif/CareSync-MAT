import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  Plus,
  Search,
  Edit2,
  Trash2,
  Clock,
  Package,
  AlertTriangle,
  UserCheck
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { CaregiverPatientBar } from '../components/common/CaregiverPatientBar';

export const MedicationsPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterActive, setFilterActive] = useState('all'); // 'all', 'active', 'inactive'
  const [selectedPatientId, setSelectedPatientId] = useState('');

  const fetchMedications = async () => {
    try {
      setLoading(true);
      const query = selectedPatientId ? `?patientId=${selectedPatientId}` : '';
      const res = await apiClient(`/medications${query}`);
      setMedications(res.data || []);
    } catch (err) {
      showToast('Error loading medications: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedications();
  }, [selectedPatientId]);

  const handleDeactivate = async (id, name, currentStatus) => {
    if (!window.confirm(`Are you sure you want to ${currentStatus ? 'deactivate' : 'activate'} ${name}?`)) {
      return;
    }
    try {
      if (currentStatus) {
        await apiClient(`/medications/${id}`, { method: 'DELETE' });
        showToast(`${name} deactivated`, 'success');
      } else {
        await apiClient(`/medications/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ isActive: true })
        });
        showToast(`${name} reactivated`, 'success');
      }
      fetchMedications();
    } catch (err) {
      showToast('Failed to update status: ' + err.message, 'error');
    }
  };

  const filteredMeds = medications.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      (m.prescribingDoctor && m.prescribingDoctor.toLowerCase().includes(search.toLowerCase()));
    if (filterActive === 'active') return matchesSearch && m.isActive;
    if (filterActive === 'inactive') return matchesSearch && !m.isActive;
    return matchesSearch;
  });

  if (loading) {
    return <LoadingSpinner fullPage label="Loading medications list..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#172554] tracking-tight">Medications</h1>
          <p className="text-sm text-slate-500">
            {isCaregiver
              ? 'View prescription details, dosage, and stock for connected patients'
              : 'Manage prescriptions, forms, and stock quantities'}
          </p>
        </div>
        {isPatient && (
          <Link
            to="/medications/new"
            className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Medication
          </Link>
        )}
      </div>

      {/* Caregiver Patient Switcher */}
      <CaregiverPatientBar
        selectedPatientId={selectedPatientId}
        onSelectPatient={setSelectedPatientId}
      />

      {/* Search & filter toolbar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by medicine name or doctor..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB]"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
          <button
            onClick={() => setFilterActive('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filterActive === 'all' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({medications.length})
          </button>
          <button
            onClick={() => setFilterActive('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filterActive === 'active' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => setFilterActive('inactive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filterActive === 'inactive' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Deactivated
          </button>
        </div>
      </div>

      {/* Grid of medications */}
      {filteredMeds.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No medications found"
          description={
            search
              ? 'No medications match your search criteria.'
              : 'You haven’t added any medications yet. Add your first medicine to get started.'
          }
          action={
            <Link
              to="/medications/new"
              className="px-4 py-2 rounded-xl bg-[#2563EB] text-white font-bold text-xs"
            >
              Add Medication
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMeds.map((med) => {
            const isLowStock = med.stock?.currentQuantity <= med.stock?.lowStockThreshold;

            return (
              <div
                key={med._id}
                className={`p-6 rounded-3xl bg-white border transition-all flex flex-col justify-between ${
                  !med.isActive
                    ? 'border-slate-200 bg-slate-50/70 opacity-75'
                    : isLowStock
                    ? 'border-orange-200 shadow-sm'
                    : 'border-slate-100 shadow-sm hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] font-bold flex items-center justify-center">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-[#172554] text-base leading-tight">
                          {med.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {med.dosageAmount} {med.dosageUnit} • <span className="capitalize">{med.form}</span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={med.isActive ? 'taken' : 'revoked'}>
                      {med.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  {/* Food Requirement Badge */}
                  {(med.foodTiming === 'before_food' || med.foodTiming === 'after_food') && (
                    <div className="mt-3">
                      {med.foodTiming === 'before_food' ? (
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

                  {med.instructions && (
                    <p className="mt-3.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      💡 {med.instructions}
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                    {med.prescribingDoctor && (
                      <p className="text-slate-500">
                        Prescribed by: <span className="font-semibold text-slate-800">{med.prescribingDoctor}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Current Stock:</span>
                      <span
                        className={`font-bold flex items-center gap-1 ${
                          isLowStock ? 'text-orange-600' : 'text-slate-800'
                        }`}
                      >
                        {isLowStock && <AlertTriangle className="w-3.5 h-3.5" />}
                        {med.stock?.currentQuantity || 0} units
                        {isLowStock && <span className="text-[10px] font-normal">(Low)</span>}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    to={`/schedules?medicationId=${med._id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-blue-700"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Schedules
                  </Link>

                  <div className="flex items-center gap-1">
                    <Link
                      to={`/medications/${med._id}/edit`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Edit Medication"
                    >
                      <Edit2 className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDeactivate(med._id, med.name, med.isActive)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title={med.isActive ? 'Deactivate' : 'Reactivate'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
