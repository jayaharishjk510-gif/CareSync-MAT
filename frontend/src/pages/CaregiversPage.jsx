import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Mail,
  Phone,
  MessageSquare,
  ShieldCheck,
  Shield,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ChevronRight,
  Plus,
  X,
  Loader2,
  Trash2,
  Save,
  Clock,
  Package,
  QrCode
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { Modal } from '../components/common/Modal';

export const CaregiversPage = () => {
  const { user, isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();

  const [caregivers, setCaregivers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Invite Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviting, setInviting] = useState(false);

  // Edit / Consent Modal State
  const [selectedRel, setSelectedRel] = useState(null);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);

  const fetchData = async () => {
    try {
      if (isPatient) {
        const [linkedRes, notifRes] = await Promise.all([
          apiClient('/caregivers/linked'),
          apiClient('/notifications?limit=5'),
        ]);
        setCaregivers(linkedRes.data || []);
        const rawNotifs = Array.isArray(notifRes.data)
          ? notifRes.data
          : notifRes.data?.notifications || [];
        setNotifications(rawNotifs.slice(0, 5));
      } else {
        const [invRes, linkedPatientsRes] = await Promise.all([
          apiClient('/caregivers/invitations'),
          apiClient('/caregivers/patients'),
        ]);
        setInvitations(invRes.data || []);
        setCaregivers(linkedPatientsRes.data || []);
      }
    } catch (err) {
      showToast('Error loading caregivers: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isPatient]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail) return;

    try {
      setInviting(true);
      await apiClient('/caregivers/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: inviteEmail,
          name: inviteName || inviteEmail.split('@')[0],
          phone: invitePhone
        }),
      });

      showToast(`Invitation sent to ${inviteEmail}`, 'success');
      setInviteEmail('');
      setInviteName('');
      setInvitePhone('');
      setInviteModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to send invitation', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRespond = async (relId, action) => {
    try {
      await apiClient(`/caregivers/invitations/${relId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(`Invitation ${action}ed!`, 'success');
      fetchData();
    } catch (err) {
      showToast(`Failed to ${action} invitation: ` + err.message, 'error');
    }
  };

  const handleSaveConsent = async () => {
    if (!selectedRel) return;
    try {
      setSavingConsent(true);
      await apiClient(`/caregivers/linked/${selectedRel._id}/consent`, {
        method: 'PUT',
        body: JSON.stringify({
          patientConsentGranted: selectedRel.patientConsentGranted,
          permissions: selectedRel.permissions,
        }),
      });

      showToast('Consent & alert preferences updated.', 'success');
      setPermissionsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('Failed to update settings: ' + err.message, 'error');
    } finally {
      setSavingConsent(false);
    }
  };

  const handleUnlink = async (relId) => {
    if (!window.confirm('Are you sure you want to unlink this caregiver?')) return;
    try {
      await apiClient(`/caregivers/linked/${relId}`, { method: 'DELETE' });
      showToast('Caregiver unlinked successfully.', 'success');
      setPermissionsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('Failed to unlink: ' + err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-3xl bg-blue-100/70" />
        <div className="h-6 w-36 bg-slate-200 rounded-lg" />
        <div className="h-20 bg-white rounded-2xl border border-slate-100" />
        <div className="h-20 bg-white rounded-2xl border border-slate-100" />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Header (Sample Match) */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-[#172554] tracking-tight">
          {isCaregiver ? 'Patients' : 'Caregivers'}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-medium">
          {isCaregiver ? 'Monitor and manage your linked patients' : 'Stay connected and keep them informed'}
        </p>
      </div>

      {/* 2. Hero Card: "Your Care Network" (Sample Match) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-100 via-blue-150 to-blue-200 p-5 sm:p-6 border border-blue-200/50 shadow-xs flex items-center justify-between">
        <div className="space-y-1 z-10 max-w-xs">
          <h2 className="text-base sm:text-lg font-extrabold text-[#172554] tracking-tight">
            {isCaregiver ? 'Your Linked Patients' : 'Your Care Network'}
          </h2>
          <p className="text-xs text-slate-600 font-medium leading-relaxed">
            {isCaregiver
              ? 'Manage linked family members and respond to patient care requests.'
              : 'Add family members or caregivers to receive updates with your consent.'}
          </p>
        </div>

        {/* Family Avatars Graphic */}
        <div className="relative shrink-0 ml-3 hidden xs:flex items-center -space-x-2">
          <div className="w-10 h-10 rounded-full bg-blue-400 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs">
            👴
          </div>
          <div className="w-11 h-11 rounded-full bg-pink-400 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs z-10">
            👩
          </div>
          <div className="w-10 h-10 rounded-full bg-indigo-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs">
            👨
          </div>
        </div>
      </div>

      {/* Caregiver Incoming Invitations (if caregiver logged in) */}
      {isCaregiver && invitations.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#172554] px-1">
            Pending Invitations ({invitations.length})
          </h3>
          {invitations.map((inv) => (
            <div
              key={inv._id}
              className="p-4 rounded-2xl bg-white border border-blue-200 shadow-xs flex items-center justify-between gap-3"
            >
              <div>
                <h4 className="font-bold text-sm text-[#172554]">
                  {inv.patientId?.name || 'Family Member'}
                </h4>
                <p className="text-xs text-slate-500">{inv.patientId?.email}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleRespond(inv._id, 'accept')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  Accept
                </button>
                <button
                  onClick={() => handleRespond(inv._id, 'reject')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. "My Caregivers (X)" Section (Sample Match) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base font-extrabold text-[#172554] tracking-tight">
            {isPatient ? `My Caregivers (${caregivers.length})` : `Linked Patients (${caregivers.length})`}
          </h3>
          <div className="flex items-center gap-2">
            <Link
              to="/linked-accounts"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shadow-2xs"
            >
              <QrCode className="w-3.5 h-3.5" />
              {isPatient ? 'QR Code' : 'Scan QR'}
            </Link>
            {isPatient && (
              <button
                onClick={() => setInviteModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Invite
              </button>
            )}
          </div>
        </div>

        {caregivers.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white border border-slate-100 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No caregivers connected yet</p>
            <p className="text-[11px] text-slate-400">Invite trusted family members to receive adherence alerts.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {caregivers.map((cg, index) => {
              const person = isPatient ? (cg.caregiverId || {}) : (cg.patientId || {});
              const name = person.name || (isPatient ? (index === 0 ? 'Amma' : index === 1 ? 'Appa' : cg.invitedEmail?.split('@')[0]) : (cg.patientId?.name || 'Patient'));
              const phone = person.phone || (isPatient ? (index === 0 ? '+91 98765 43210' : index === 1 ? '+91 87654 32109' : '+91 90000 00000') : (person.email || 'Connected Patient'));
              const avatarBg = index % 2 === 0 ? 'bg-pink-100 text-pink-700' : 'bg-blue-100 text-[#2563EB]';
              const isConsentActive = cg.patientConsentGranted !== false;

              return (
                <div
                  key={cg._id}
                  onClick={() => {
                    setSelectedRel(cg);
                    setPermissionsModalOpen(true);
                  }}
                  className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs hover:border-blue-200 transition-all flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Caregiver Avatar */}
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full ${avatarBg} font-bold text-sm flex items-center justify-center shrink-0 border border-white shadow-xs`}>
                      {name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h4 className="font-extrabold text-xs sm:text-sm text-[#172554] truncate group-hover:text-[#2563EB] transition-colors">
                        {name}
                      </h4>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {phone}
                      </p>

                      {/* Pill Chips for Alert Channels */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-[10px] font-semibold border border-blue-100">
                          <MessageSquare className="w-2.5 h-2.5" />
                          SMS Alerts
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-[10px] font-semibold border border-blue-100">
                          <Mail className="w-2.5 h-2.5" />
                          Email Reports
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Active Status Badge + Arrow */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                      isConsentActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                        : 'bg-amber-50 text-amber-700 border-amber-200/80'
                    }`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isConsentActive ? 'Active' : 'Consent Paused'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. "Recent Notifications" Section (Sample Match with Dynamic Data Support) */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base font-extrabold text-[#172554] tracking-tight">
            Recent Notifications
          </h3>
          <Link
            to="/notifications"
            className="text-xs font-semibold text-slate-400 hover:text-[#2563EB] flex items-center gap-0.5 transition-colors"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs divide-y divide-slate-100 overflow-hidden">
          {notifications.length > 0 ? (
            notifications.map((notif) => {
              const isMissed = notif.type === 'missed_dose' || notif.type === 'missed';
              const isTaken = notif.type === 'dose_taken' || notif.type === 'taken';
              const isStock = notif.type === 'low_stock';
              const timeDisplay = notif.createdAt
                ? new Date(notif.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
                : 'Just now';

              return (
                <div key={notif._id || notif.id} className="p-3.5 flex items-start gap-3 hover:bg-slate-50/60 transition-colors">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      isMissed
                        ? 'bg-rose-100 text-rose-600'
                        : isTaken
                        ? 'bg-emerald-100 text-emerald-600'
                        : isStock
                        ? 'bg-amber-100 text-amber-600'
                        : 'bg-blue-100 text-[#2563EB]'
                    }`}
                  >
                    {isMissed ? (
                      <AlertCircle className="w-4 h-4" />
                    ) : isTaken ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : isStock ? (
                      <Package className="w-4 h-4" />
                    ) : (
                      <Calendar className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-xs text-[#172554] truncate">
                        {isMissed
                          ? 'Missed Dose Alert'
                          : isTaken
                          ? 'Dose Taken'
                          : isStock
                          ? 'Low Stock Notice'
                          : 'Care Network Update'}
                      </h4>
                      <span className="text-[10px] text-slate-400 shrink-0 ml-2">{timeDisplay}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              No notifications yet.
            </div>
          )}
        </div>
      </div>

      {/* 5. "Privacy & Consent" Link Card (Sample Match) */}
      <div
        onClick={() => {
          if (caregivers.length > 0) {
            setSelectedRel(caregivers[0]);
            setPermissionsModalOpen(true);
          } else {
            showToast('Add a caregiver to customize privacy & consent rules.', 'info');
          }
        }}
        className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-blue-200 transition-all flex items-center justify-between gap-3 cursor-pointer group"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-extrabold text-xs text-[#172554] group-hover:text-[#2563EB] transition-colors">
              Privacy & Consent
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              You control what information is shared with your caregivers.
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
      </div>

      {/* MODAL 1: Invite Caregiver */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Add Family Caregiver"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            Enter your family member's details. They will receive an invitation to view your medication status with your consent.
          </p>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Relationship / Name (e.g. Amma, Appa)
            </label>
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Amma, Son, Dr. Smith"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="caregiver@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Phone Number (Optional for SMS Alerts)
            </label>
            <input
              type="tel"
              value={invitePhone}
              onChange={(e) => setInvitePhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviting}
              className="px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-2"
            >
              {inviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Send Invitation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Consent & Permissions Settings */}
      <Modal
        isOpen={permissionsModalOpen}
        onClose={() => setPermissionsModalOpen(false)}
        title={isPatient ? 'Caregiver Permissions & Consent' : 'Patient Connection & Permissions'}
      >
        {selectedRel && (
          <div className="space-y-4 text-xs">
            {/* Global Consent */}
            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-800">Consent Authorization</h4>
                <p className="text-[11px] text-slate-500">
                  {isPatient
                    ? 'Allow this caregiver to access your health records'
                    : 'Sharing permission granted by the patient'}
                </p>
              </div>
              {isPatient ? (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRel.patientConsentGranted}
                    onChange={(e) =>
                      setSelectedRel((prev) => ({
                        ...prev,
                        patientConsentGranted: e.target.checked
                      }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#2563EB]"></div>
                </label>
              ) : (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  selectedRel.patientConsentGranted !== false
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {selectedRel.patientConsentGranted !== false ? 'Active & Granted' : 'Paused / Revoked'}
                </span>
              )}
            </div>

            {/* Permissions */}
            <div className="space-y-2 pt-1">
              {isPatient ? (
                <>
                  <label className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 border border-slate-100 cursor-pointer">
                    <span className="font-semibold text-slate-700">View Today's Schedules & Doses</span>
                    <input
                      type="checkbox"
                      checked={selectedRel.permissions?.viewSchedules}
                      onChange={(e) =>
                        setSelectedRel((prev) => ({
                          ...prev,
                          permissions: { ...prev.permissions, viewSchedules: e.target.checked }
                        }))
                      }
                      className="w-4 h-4 rounded text-[#2563EB] focus:ring-blue-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 border border-slate-100 cursor-pointer">
                    <span className="font-semibold text-slate-700">Receive Missed Dose Alerts (SMS & Email)</span>
                    <input
                      type="checkbox"
                      checked={selectedRel.permissions?.receiveMissedDoseAlerts}
                      onChange={(e) =>
                        setSelectedRel((prev) => ({
                          ...prev,
                          permissions: { ...prev.permissions, receiveMissedDoseAlerts: e.target.checked }
                        }))
                      }
                      className="w-4 h-4 rounded text-[#2563EB] focus:ring-blue-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 border border-slate-100 cursor-pointer">
                    <span className="font-semibold text-slate-700">Receive Low-Stock Pharmacy Alerts</span>
                    <input
                      type="checkbox"
                      checked={selectedRel.permissions?.receiveLowStockAlerts}
                      onChange={(e) =>
                        setSelectedRel((prev) => ({
                          ...prev,
                          permissions: { ...prev.permissions, receiveLowStockAlerts: e.target.checked }
                        }))
                      }
                      className="w-4 h-4 rounded text-[#2563EB] focus:ring-blue-500"
                    />
                  </label>
                </>
              ) : (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between text-slate-700 font-medium">
                    <span>Daily Schedule Access:</span>
                    <span className={`font-bold ${selectedRel.permissions?.viewSchedules !== false ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {selectedRel.permissions?.viewSchedules !== false ? 'Allowed' : 'Restricted'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700 font-medium">
                    <span>Adherence Stats Access:</span>
                    <span className={`font-bold ${selectedRel.permissions?.viewAdherence !== false ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {selectedRel.permissions?.viewAdherence !== false ? 'Allowed' : 'Restricted'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700 font-medium">
                    <span>Missed Dose Alerts:</span>
                    <span className={`font-bold ${selectedRel.permissions?.receiveMissedDoseAlerts !== false ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {selectedRel.permissions?.receiveMissedDoseAlerts !== false ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700 font-medium">
                    <span>Low Stock Pharmacy Alerts:</span>
                    <span className={`font-bold ${selectedRel.permissions?.receiveLowStockAlerts !== false ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {selectedRel.permissions?.receiveLowStockAlerts !== false ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-200/60">
                    Sharing permissions are managed directly by your patient in their settings.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleUnlink(selectedRel._id)}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isPatient ? 'Unlink Caregiver' : 'Disconnect from Patient'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermissionsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  {isPatient ? 'Cancel' : 'Close'}
                </button>
                {isPatient && (
                  <button
                    type="button"
                    onClick={handleSaveConsent}
                    disabled={savingConsent}
                    className="px-4 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold shadow-xs flex items-center gap-1.5"
                  >
                    {savingConsent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save Changes'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
