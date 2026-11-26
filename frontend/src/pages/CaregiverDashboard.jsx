import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CalendarCheck,
  LineChart,
  Package,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pill,
  Lock,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  QrCode,
  Loader2
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';

export const CaregiverDashboard = () => {
  const { showToast } = useNotification();
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientData, setPatientData] = useState({
    doses: [],
    summary: {},
    adherence: {},
    stock: {},
    relationship: null,
  });
  const [loading, setLoading] = useState(true);
  const [patientLoading, setPatientLoading] = useState(false);
  const [confirmingDoseId, setConfirmingDoseId] = useState(null);

  // Safe patient ID & object resolution
  const getPatientId = (p) =>
    p?.patientId?._id || p?.patientId?.id || (typeof p?.patientId === 'string' ? p.patientId : p?._id);

  const getPatientObj = (p) =>
    typeof p?.patientId === 'object' && p?.patientId !== null
      ? p.patientId
      : { _id: getPatientId(p), name: 'Patient' };

  // Fetch linked patients
  useEffect(() => {
    const fetchLinkedPatients = async () => {
      try {
        setLoading(true);
        const res = await apiClient('/caregivers/patients');
        const list = res.data || [];
        setPatients(list);
        if (list.length > 0) {
          const firstId = getPatientId(list[0]);
          setSelectedPatientId(firstId);
        }
      } catch (err) {
        showToast('Error loading linked patients: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchLinkedPatients();
  }, []);

  // Fetch data for selected patient (respecting consent & permissions)
  useEffect(() => {
    if (!selectedPatientId) return;

    const currentRel = patients.find((p) => getPatientId(p) === selectedPatientId);
    const isConsentActive = currentRel?.patientConsentGranted !== false;

    // If consent is revoked or paused, clear data and do not query private health records
    if (!isConsentActive) {
      setPatientData({
        doses: [],
        summary: {},
        adherence: {},
        stock: {},
        relationship: currentRel,
      });
      return;
    }

    const fetchSelectedPatientData = async () => {
      try {
        setPatientLoading(true);
        const perms = currentRel?.permissions || {};

        const promises = [
          perms.viewSchedules !== false
            ? apiClient(`/doses/today?patientId=${selectedPatientId}`).catch(() => ({ data: { doses: [], summary: {} } }))
            : Promise.resolve({ data: { doses: [], summary: {} } }),
          perms.viewAdherence !== false
            ? apiClient(`/adherence/stats?patientId=${selectedPatientId}&days=7`).catch(() => ({ data: { summary: {} } }))
            : Promise.resolve({ data: { summary: {} } }),
          perms.receiveLowStockAlerts !== false
            ? apiClient(`/stock/overview?patientId=${selectedPatientId}`).catch(() => ({ data: { medications: [], lowStockMedications: [] } }))
            : Promise.resolve({ data: { medications: [], lowStockMedications: [] } }),
        ];

        const [todayRes, adhRes, stockRes] = await Promise.all(promises);

        setPatientData({
          doses: todayRes.data?.doses || [],
          summary: todayRes.data?.summary || {},
          adherence: adhRes.data?.summary || {},
          stock: stockRes.data || {},
          relationship: currentRel,
        });
      } catch (err) {
        showToast('Error loading patient details: ' + err.message, 'error');
      } finally {
        setPatientLoading(false);
      }
    };

    fetchSelectedPatientData();
  }, [selectedPatientId, patients]);

  // Caregiver dose confirmation
  const handleTakeDose = async (doseId) => {
    try {
      setConfirmingDoseId(doseId);
      await apiClient(`/doses/${doseId}/take`, { method: 'POST' });
      showToast('Dose confirmed as taken! Inventory updated.', 'success');

      // Optimistic update of schedule and completion metrics
      setPatientData((prev) => {
        const updatedDoses = prev.doses.map((d) =>
          d._id === doseId || d.id === doseId
            ? { ...d, status: 'taken', takenAt: new Date().toISOString() }
            : d
        );
        const taken = updatedDoses.filter((d) => d.status === 'taken').length;
        const total = updatedDoses.length;
        const missed = updatedDoses.filter((d) => d.status === 'missed').length;
        const pending = updatedDoses.filter((d) => d.status === 'pending').length;

        return {
          ...prev,
          doses: updatedDoses,
          summary: {
            ...prev.summary,
            taken,
            missed,
            pending,
            completionPercentage: total > 0 ? Math.round((taken / total) * 100) : 100,
          },
        };
      });

      // Background re-sync of stock
      apiClient(`/stock/overview?patientId=${selectedPatientId}`)
        .then((res) => {
          setPatientData((prev) => ({ ...prev, stock: res.data || {} }));
        })
        .catch(() => {});
    } catch (err) {
      showToast('Failed to record dose: ' + err.message, 'error');
    } finally {
      setConfirmingDoseId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Loading caregiver dashboard..." />;
  }

  if (patients.length === 0) {
    return (
      <div className="space-y-5">
        <EmptyState
          icon={Users}
          title="No linked patients yet"
          description="Scan a patient's QR code or ask family members to invite you as a caregiver using your account email address."
        />
        <div className="flex justify-center">
          <Link
            to="/linked-accounts"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            <QrCode className="w-4 h-4" />
            Scan Patient QR Code
          </Link>
        </div>
      </div>
    );
  }

  const selectedRel = patients.find((p) => getPatientId(p) === selectedPatientId);
  const selectedPatient = selectedRel ? getPatientObj(selectedRel) : null;
  const rel = patientData.relationship || selectedRel;
  const isConsentActive = rel?.patientConsentGranted !== false;
  const perms = rel?.permissions || {
    viewSchedules: true,
    viewAdherence: true,
    receiveMissedDoseAlerts: true,
    receiveLowStockAlerts: true
  };

  return (
    <div className="space-y-6">
      {/* Patient Selector Strip */}
      <div className="p-4 rounded-3xl bg-white border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-sm text-[#172554]">Monitoring Patient:</h2>
            <p className="text-xs text-slate-500">Select family member to review adherence</p>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {patients.map((p) => {
            const pId = getPatientId(p);
            const pObj = getPatientObj(p);
            const active = pId === selectedPatientId;
            return (
              <button
                key={pId}
                onClick={() => setSelectedPatientId(pId)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pObj?.name || 'Patient'}
              </button>
            );
          })}
          <Link
            to="/linked-accounts"
            className="px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 text-[#2563EB] hover:bg-blue-100 flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <QrCode className="w-3.5 h-3.5" />
            Manage Links
          </Link>
        </div>
      </div>

      {patientLoading ? (
        <LoadingSpinner label="Fetching patient records..." />
      ) : !isConsentActive ? (
        /* Consent Revoked / Paused State */
        <div className="p-8 rounded-3xl bg-amber-50/70 border border-amber-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-extrabold text-base text-amber-900">
              Sharing Consent Paused by Patient
            </h3>
            <p className="text-xs text-amber-700 leading-relaxed">
              {selectedPatient?.name || 'This patient'} has paused or revoked sharing consent with your account.
              Medication schedules, adherence history, and pharmacy stock remain private until consent is re-granted in their settings.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/linked-accounts"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors"
            >
              <QrCode className="w-4 h-4" />
              Manage Connection
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Patient Header & Consent Status */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#1E40AF] to-[#172554] text-white shadow-xl shadow-blue-950/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-blue-200 uppercase tracking-wider block">
                  Family Member Health Dashboard
                </span>
                <h1 className="text-2xl font-black mt-1">{selectedPatient?.name}</h1>
                <p className="text-xs text-blue-100 mt-0.5">
                  {selectedPatient?.email} • Time Zone: {selectedPatient?.timeZone || 'UTC'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  <span>Consent: Active & Granted</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics (Gated by perms.viewAdherence) */}
          {perms.viewAdherence !== false ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Today's Completion
                </span>
                <p className="mt-2 text-2xl font-black text-slate-900">
                  {patientData.summary?.completionPercentage ?? 0}%
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {patientData.summary?.taken ?? 0} of {patientData.summary?.total ?? 0} doses taken
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  7-Day Adherence
                </span>
                <p className="mt-2 text-2xl font-black text-brand-600">
                  {patientData.adherence?.adherenceRate ?? 100}%
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Current streak: {patientData.adherence?.streakDays ?? 0} days
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Attention Required
                </span>
                <p className="mt-2 text-2xl font-black text-rose-600">
                  {(patientData.summary?.missed || 0) + (patientData.summary?.pending || 0)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {patientData.summary?.missed || 0} missed, {patientData.summary?.pending || 0} due now
                </p>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3 text-slate-600">
              <Lock className="w-5 h-5 text-slate-400 shrink-0" />
              <p className="text-xs font-medium">
                Adherence metrics and streak statistics are hidden per patient's privacy settings.
              </p>
            </div>
          )}

          {/* Today's Schedule View (Gated by perms.viewSchedules) */}
          {perms.viewSchedules !== false ? (
            <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100 flex items-center justify-between">
                <span>{selectedPatient?.name}'s Schedule for Today</span>
                <span className="text-xs font-normal text-slate-400">
                  {patientData.doses?.length || 0} scheduled
                </span>
              </h3>

              {patientData.doses?.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No doses scheduled for this patient today.
                </p>
              ) : (
                <div className="space-y-3">
                  {patientData.doses?.map((dose) => {
                    const isTaken = dose.status === 'taken';
                    const isMissed = dose.status === 'missed';
                    const isPending = dose.status === 'pending';
                    const isConfirming = confirmingDoseId === (dose._id || dose.id);
                    const timeStr = new Date(dose.scheduledTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={dose._id || dose.id}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isTaken
                            ? 'bg-white border-slate-100'
                            : isMissed
                            ? 'bg-rose-50/50 border-rose-200'
                            : isPending
                            ? 'bg-amber-50/50 border-amber-200'
                            : 'bg-white border-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isTaken
                                ? 'bg-emerald-100 text-emerald-700'
                                : isMissed
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <Pill className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-bold text-sm text-slate-800">
                                {dose.medicationId?.name || 'Medication'}
                              </h4>
                              {dose.medicationId?.foodTiming === 'before_food' && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-extrabold border border-emerald-200">
                                  🥗 BEFORE FOOD
                                </span>
                              )}
                              {dose.medicationId?.foodTiming === 'after_food' && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-extrabold border border-amber-200">
                                  🍲 AFTER FOOD
                                </span>
                              )}
                              <Badge variant={dose.status}>{dose.status?.toUpperCase()}</Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Scheduled for <span className="font-bold text-slate-700">{timeStr}</span> •{' '}
                              {dose.medicationId?.dosageAmount} {dose.medicationId?.dosageUnit}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          {isTaken ? (
                            <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl">
                              <CheckCircle2 className="w-4 h-4" />
                              Confirmed Taken
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleTakeDose(dose._id || dose.id)}
                              disabled={isConfirming}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs ${
                                isMissed
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                  : 'bg-brand-600 hover:bg-brand-700 text-white'
                              }`}
                            >
                              {isConfirming ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  Recording...
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Confirm Taken
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3 text-slate-600">
              <Lock className="w-5 h-5 text-slate-400 shrink-0" />
              <p className="text-xs font-medium">
                Daily medication schedule viewing is disabled per patient's privacy settings.
              </p>
            </div>
          )}

          {/* Low Stock Overview for Patient (Gated by perms.receiveLowStockAlerts) */}
          {perms.receiveLowStockAlerts !== false ? (
            <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-amber-500" />
                  Patient Medicine Inventory
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  {patientData.stock?.lowStockCount || 0} items low in supply
                </span>
              </h3>

              {patientData.stock?.medications?.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No medication stock records available.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {patientData.stock?.medications?.map((m) => {
                    const currentQty = Number(m.stock?.currentQuantity ?? 0);
                    const threshold = Number(m.stock?.lowStockThreshold ?? 5);
                    const isLow = currentQty <= threshold;
                    return (
                      <div
                        key={m._id || m.id}
                        className={`p-4 rounded-2xl border ${
                          isLow ? 'bg-orange-50/50 border-orange-200' : 'bg-slate-50/50 border-slate-100'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <h4 className="font-bold text-sm text-slate-900">{m.name}</h4>
                          <Badge variant={isLow ? 'lowStock' : 'taken'}>
                            {isLow ? 'LOW SUPPLY' : 'OK'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">
                          Remaining:{' '}
                          <span className="font-extrabold text-slate-800">
                            {currentQty} units
                          </span>{' '}
                          (Alert threshold: {threshold})
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3 text-slate-600">
              <Lock className="w-5 h-5 text-slate-400 shrink-0" />
              <p className="text-xs font-medium">
                Medication stock and pharmacy refill monitoring is disabled per patient's privacy settings.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
};
