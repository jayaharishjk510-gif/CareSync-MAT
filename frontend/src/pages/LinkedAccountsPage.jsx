import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  QrCode,
  Camera,
  Trash2,
  Shield,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Plus,
  Loader2,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { apiClient } from '../api/client';
import { Modal } from '../components/common/Modal';
import { QrCodeGenerator } from '../components/common/QrCodeGenerator';
import { QrCodeScanner } from '../components/common/QrCodeScanner';
import { formatDisplayDate } from '../utils/dateUtils';

export const LinkedAccountsPage = () => {
  const { user, isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [linkedList, setLinkedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unlinkingId, setUnlinkingId] = useState(null);

  // Modals
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const fetchLinkedAccounts = async () => {
    try {
      setLoading(true);
      if (isPatient) {
        const res = await apiClient('/caregivers/linked');
        setLinkedList(res.data || []);
      } else {
        const res = await apiClient('/caregivers/patients');
        setLinkedList(res.data || []);
      }
    } catch (err) {
      showToast('Error loading linked accounts: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinkedAccounts();
  }, [isPatient]);

  const handleUnlink = async (relId, name) => {
    if (!window.confirm(`Are you sure you want to remove access for ${name || 'this account'}?`)) return;

    try {
      setUnlinkingId(relId);
      await apiClient(`/caregivers/linked/${relId}`, { method: 'DELETE' });
      showToast('Connection successfully removed.', 'success');
      // Optimistic update
      setLinkedList((prev) => prev.filter((item) => (item._id || item.id) !== relId));
      fetchLinkedAccounts();
    } catch (err) {
      showToast('Failed to unlink: ' + err.message, 'error');
    } finally {
      setUnlinkingId(null);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5 animate-fade-in pb-12 text-[#172554]">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <Link
            to={-1}
            className="p-2 rounded-2xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Linked Accounts</h1>
            <p className="text-xs text-slate-500 font-medium">
              {isPatient
                ? 'Authorized family members & caregivers'
                : 'Connected patients under your care'}
            </p>
          </div>
        </div>

        {/* Action button based on role */}
        {isPatient ? (
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 shrink-0"
          >
            <QrCode className="w-4 h-4" />
            <span>Show QR Code</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setScanModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-4 h-4" />
            <span>Scan QR Code</span>
          </button>
        )}
      </div>

      {/* Explanation Banner */}
      <div className="p-4 rounded-3xl bg-blue-50/70 border border-blue-200/60 shadow-2xs space-y-2">
        <div className="flex items-center gap-2 font-extrabold text-xs text-[#172554]">
          <Shield className="w-4 h-4 text-[#2563EB]" />
          <span>Patient-Controlled Privacy & Consent</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {isPatient
            ? 'Caregivers can only view your medication schedules, adherence statuses, and refill alerts with your active consent. You can unlink or revoke access at any time.'
            : 'You are viewing patient records shared with your account. You will receive adherence alerts and missed dose notifications according to permissions granted.'}
        </p>
      </div>

      {/* Linked Accounts List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold tracking-tight text-[#172554]">
            Active Connections ({linkedList.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 rounded-3xl bg-white border border-slate-100 text-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB] mx-auto" />
            <p className="text-xs font-semibold text-slate-500">Loading connections...</p>
          </div>
        ) : linkedList.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border border-slate-100 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-extrabold text-sm text-[#172554]">No Linked Accounts Yet</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                {isPatient
                  ? 'Connect family members by displaying your personal invite QR code.'
                  : 'Scan a patient’s CareSync QR code to link them to your caregiver dashboard.'}
              </p>
            </div>
            <div className="pt-2">
              {isPatient ? (
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] text-white font-bold text-xs shadow-xs hover:bg-blue-700"
                >
                  Generate Invite QR Code
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setScanModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] text-white font-bold text-xs shadow-xs hover:bg-blue-700"
                >
                  Scan Patient QR Code
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {linkedList.map((rel) => {
              const otherUser = isPatient ? rel.caregiverId : rel.patientId;
              const displayName = otherUser?.name || rel.invitedEmail || 'Family Member';
              const displayEmail = otherUser?.email || rel.invitedEmail || '';
              const linkedDate = rel.acceptedAt || rel.invitedAt || Date.now();

              return (
                <div
                  key={rel._id || rel.id}
                  className="p-4 rounded-3xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-blue-100 text-[#2563EB] font-black text-sm flex items-center justify-center shrink-0 border border-blue-200">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-[#172554] truncate">
                            {displayName}
                          </h4>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{displayEmail}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Linked on {formatDisplayDate(linkedDate)} {rel.linkedVia === 'qr_code' && '• via QR Code'}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleUnlink(rel._id || rel.id, displayName)}
                      disabled={unlinkingId === (rel._id || rel.id)}
                      className="p-2 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0"
                      title="Unlink and remove connection"
                    >
                      {unlinkingId === (rel._id || rel.id) ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Permissions Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-50 text-[10px] text-slate-500">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                      Schedules: {rel.permissions?.viewSchedules ? 'Granted' : 'Off'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                      Missed Alerts: {rel.permissions?.receiveMissedDoseAlerts ? 'SMS/In-app' : 'Off'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                      Stock Alerts: {rel.permissions?.receiveLowStockAlerts ? 'On' : 'Off'}
                    </span>
                  </div>

                  {/* Switch active patient button for caregivers */}
                  {isCaregiver && (
                    <div className="pt-1">
                      <Link
                        to="/caregiver-dashboard"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        <span>Open Patient Dashboard</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL 1: QR Code Generator (Patient) */}
      <Modal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Invite Caregiver via QR Code"
      >
        <QrCodeGenerator onClose={() => setQrModalOpen(false)} />
      </Modal>

      {/* MODAL 2: QR Code Scanner (Caregiver) */}
      <Modal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        title="Scan Patient QR Code"
      >
        <QrCodeScanner
          onLinked={() => {
            setScanModalOpen(false);
            fetchLinkedAccounts();
          }}
          onClose={() => setScanModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

export default LinkedAccountsPage;

