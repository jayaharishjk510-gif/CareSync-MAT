import React, { useState, useEffect } from 'react';
import { Users, ShieldCheck, ShieldAlert, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { Link } from 'react-router-dom';

export const CaregiverPatientBar = ({ selectedPatientId, onSelectPatient }) => {
  const { isCaregiver } = useAuth();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);

  const getPatientId = (p) =>
    p?.patientId?._id || p?.patientId?.id || (typeof p?.patientId === 'string' ? p.patientId : p?._id);

  const getPatientObj = (p) =>
    typeof p?.patientId === 'object' && p?.patientId !== null
      ? p.patientId
      : { _id: getPatientId(p), name: 'Patient' };

  useEffect(() => {
    if (!isCaregiver) return;

    const fetchPatients = async () => {
      try {
        setLoading(true);
        const res = await apiClient('/caregivers/patients');
        const list = res.data || [];
        setPatients(list);

        // If no patient is selected yet, select the first one
        if (list.length > 0 && !selectedPatientId && onSelectPatient) {
          onSelectPatient(getPatientId(list[0]));
        }
      } catch (err) {
        console.error('Failed to fetch linked patients:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, [isCaregiver]);

  if (!isCaregiver) return null;

  if (patients.length === 0 && !loading) {
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>You have no connected patients with active consent yet.</span>
        </div>
        <Link
          to="/caregivers"
          className="font-bold text-brand-600 hover:text-brand-700 underline shrink-0"
        >
          Check Patient Invitations &rarr;
        </Link>
      </div>
    );
  }

  const selectedRel = patients.find((p) => getPatientId(p) === selectedPatientId);
  const isConsentActive = selectedRel?.patientConsentGranted !== false;

  return (
    <div className="p-3.5 px-4 rounded-2xl bg-white border border-blue-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs font-bold text-[#172554]">
        <Users className="w-4 h-4 text-[#2563EB]" />
        <span>Monitoring Patient:</span>
        <select
          value={selectedPatientId || ''}
          onChange={(e) => onSelectPatient && onSelectPatient(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-blue-200 bg-[#EFF6FF] text-[#172554] font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
        >
          {patients.map((p) => {
            const pId = getPatientId(p);
            const pObj = getPatientObj(p);
            return (
              <option key={pId} value={pId}>
                {pObj?.name || 'Patient'} {pObj?.email ? `(${pObj.email})` : ''}
              </option>
            );
          })}
        </select>
      </div>

      <div
        className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full w-fit ${
          isConsentActive
            ? 'text-emerald-700 bg-emerald-50'
            : 'text-amber-700 bg-amber-50'
        }`}
      >
        {isConsentActive ? (
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
        )}
        <span>
          {isConsentActive
            ? 'Consent Active: Full Schedule & Stock Access'
            : 'Consent Inactive / Paused by Patient'}
        </span>
      </div>
    </div>
  );
};
