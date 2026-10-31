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
  QrCode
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

  // Fetch linked patients
  useEffect(() => {
    const fetchLinkedPatients = async () => {
      try {
        setLoading(true);
        const res = await apiClient('/caregivers/patients');
        setPatients(res.data || []);
        if (res.data?.length > 0) {
          setSelectedPatientId(res.data[0].patientId?._id);
        }
      } catch (err) {
        showToast('Error loading linked patients: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchLinkedPatients();
  }, []);

  // Fetch data for selected patient
  useEffect(() => {
    if (!selectedPatientId) return;

    const fetchSelectedPatientData = async () => {
      try {
        setPatientLoading(true);
        const currentRel = patients.find((p) => p.patientId?._id === selectedPatientId);

        const promises = [
          apiClient(`/doses/today?patientId=${selectedPatientId}`).catch(() => ({ data: { doses: [], summary: {} } })),
          apiClient(`/adherence/stats?patientId=${selectedPatientId}&days=7`).catch(() => ({ data: { summary: {} } })),
          apiClient(`/stock/overview?patientId=${selectedPatientId}`).catch(() => ({ data: { medications: [], lowStockMedications: [] } })),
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

  const selectedPatient = patients.find((p) => p.patientId?._id === selectedPatientId)?.patientId;
  const rel = patientData.relationship;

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
            const active = p.patientId?._id === selectedPatientId;
            return (
              <button
                key={p.patientId?._id}
                onClick={() => setSelectedPatientId(p.patientId?._id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.patientId?.name}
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

              <div className="flex items-center gap-2">
                <div className="px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-300" />
                  <span>
                    Consent: {rel?.patientConsentGranted ? 'Active & Granted' : 'Revoked'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Today's Completion
              </span>
              <p className="mt-2 text-2xl font-black text-slate-900">
                {patientData.summary?.completionPercentage || 0}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {patientData.summary?.taken || 0} of {patientData.summary?.total || 0} doses taken
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                7-Day Adherence
              </span>
              <p className="mt-2 text-2xl font-black text-brand-600">
                {patientData.adherence?.adherenceRate || 100}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Current streak: {patientData.adherence?.streakDays || 0} days
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Overdue / Missed
              </span>
              <p className="mt-2 text-2xl font-black text-rose-600">
                {(patientData.summary?.missed || 0) + (patientData.summary?.pending || 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {patientData.summary?.missed || 0} missed, {patientData.summary?.pending || 0} pending
              </p>
            </div>
          </div>

          {/* Today's Schedule View */}
          <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100">
              {selectedPatient?.name}'s Schedule for Today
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
                  const timeStr = new Date(dose.scheduledTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={dose._id}
                      className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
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
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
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
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-slate-800">
                              {dose.medicationId?.name}
                            </h4>
                            <Badge variant={dose.status}>{dose.status.toUpperCase()}</Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Scheduled for <span className="font-bold text-slate-700">{timeStr}</span> •{' '}
                            {dose.medicationId?.dosageAmount} {dose.medicationId?.dosageUnit}
                          </p>
                        </div>
                      </div>

                      <div>
                        {isTaken ? (
                          <div className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" />
                            Confirmed Taken
                          </div>
                        ) : isMissed ? (
                          <div className="flex items-center gap-1 text-xs font-bold text-rose-600">
                            <AlertTriangle className="w-4 h-4" />
                            Overdue
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Awaiting confirmation</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Low Stock Overview for Patient */}
          <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-500" />
              Patient Medicine Inventory
            </h3>

            {patientData.stock?.medications?.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No medication stock records available.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {patientData.stock?.medications?.map((m) => {
                  const isLow = m.stock?.currentQuantity <= m.stock?.lowStockThreshold;
                  return (
                    <div
                      key={m._id}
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
                          {m.stock?.currentQuantity} units
                        </span>{' '}
                        (Alert threshold: {m.stock?.lowStockThreshold})
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
