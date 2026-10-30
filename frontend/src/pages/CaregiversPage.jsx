import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Mail,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Settings2,
  Trash2,
  Lock,
  Save,
  Check,
  Clock
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';

export const CaregiversPage = () => {
  const { isPatient, isCaregiver } = useAuth();
  const { showToast } = useNotification();

  // Patient view states
  const [caregivers, setCaregivers] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);

  // Caregiver view states
  const [invitations, setInvitations] = useState([]);

  // Shared loading & modal states
  const [loading, setLoading] = useState(true);
  const [selectedRel, setSelectedRel] = useState(null);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      if (isPatient) {
        const res = await apiClient('/caregivers/linked');
        setCaregivers(res.data || []);
      } else {
        const res = await apiClient('/caregivers/invitations');
        setInvitations(res.data || []);
      }
    } catch (err) {
      showToast('Error loading caregiver relationships: ' + err.message, 'error');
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
        body: JSON.stringify({ email: inviteEmail }),
      });
      showToast(`Invitation sent to ${inviteEmail}`, 'success');
      setInviteEmail('');
      fetchData();
    } catch (err) {
      showToast(err.message || 'Invitation failed', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRespondInvitation = async (id, action) => {
    try {
      await apiClient(`/caregivers/invitations/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(`Invitation ${action}ed!`, 'success');
      fetchData();
    } catch (err) {
      showToast(`Failed to ${action} invitation: ` + err.message, 'error');
    }
  };

  const handleOpenPermissions = (rel) => {
    setSelectedRel({
      ...rel,
      permissions: { ...rel.permissions },
    });
    setPermissionsModalOpen(true);
  };

  const handleSaveConsent = async (e) => {
    e.preventDefault();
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

      showToast('Permissions and consent updated successfully', 'success');
      setPermissionsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('Failed to update permissions: ' + err.message, 'error');
    } finally {
      setSavingConsent(false);
    }
  };

  const handleUnlink = async (id) => {
    if (!window.confirm('Are you sure you want to unlink this caregiver?')) return;
    try {
      await apiClient(`/caregivers/linked/${id}`, { method: 'DELETE' });
      showToast('Caregiver unlinked', 'success');
      fetchData();
    } catch (err) {
      showToast('Failed to unlink: ' + err.message, 'error');
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Loading caregiver network..." />;
  }

  // CAREGIVER PORTAL: Shows received invitations
  if (isCaregiver) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Caregiver Invitations</h1>
          <p className="text-sm text-slate-500">
            Patients who have invited you to monitor their medication adherence
          </p>
        </div>

        {invitations.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No pending invitations"
            description="When a family member or patient invites you using your email, the invitation will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {invitations.map((inv) => (
              <div
                key={inv._id}
                className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 text-brand-600 font-bold flex items-center justify-center">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-slate-900">{inv.patientId?.name}</h3>
                      <p className="text-xs text-slate-500">{inv.patientId?.email}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mt-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    This patient would like you to be their designated caregiver. You will be able to view their medication schedule and receive missed dose alerts.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => handleRespondInvitation(inv._id, 'accept')}
                    className="flex-1 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    Accept Invitation
                  </button>
                  <button
                    onClick={() => handleRespondInvitation(inv._id, 'reject')}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // PATIENT PORTAL: Invite caregivers & manage consent
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Caregiver Coordination & Consent</h1>
        <p className="text-sm text-slate-500">
          Invite trusted family members and manage granular data sharing and alert permissions
        </p>
      </div>

      {/* Invite Caregiver Card */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
        <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
          <UserPlus className="w-5 h-5 text-brand-600" />
          Invite a Family Caregiver
        </h3>

        <form onSubmit={handleInvite} className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="caregiver.family@example.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800"
            />
          </div>
          <button
            type="submit"
            disabled={inviting}
            className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            Send Invitation
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-400">
          Caregivers must accept your invitation before any medication information or alerts are shared.
        </p>
      </div>

      {/* Linked Caregivers List */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
        <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100">
          Designated Caregivers ({caregivers.length})
        </h3>

        {caregivers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No caregivers linked yet"
            description="Invite family members above so they can help you maintain high adherence and peace of mind."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {caregivers.map((rel) => {
              const isAccepted = rel.status === 'accepted';
              const hasConsent = rel.patientConsentGranted;

              return (
                <div
                  key={rel._id}
                  className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-sm">
                          {rel.caregiverId?.name || rel.invitedEmail}
                        </h4>
                        <p className="text-xs text-slate-500">{rel.invitedEmail}</p>
                      </div>
                      <Badge variant={isAccepted ? 'accepted' : 'pending'}>
                        {rel.status.toUpperCase()}
                      </Badge>
                    </div>

                    {/* Permissions summary */}
                    <div className="mt-4 pt-3 border-t border-slate-200/60 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Patient Consent:</span>
                        <span
                          className={`font-bold ${
                            hasConsent ? 'text-[#2563EB]' : 'text-rose-600'
                          }`}
                        >
                          {hasConsent ? 'Granted' : 'Revoked'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Missed Dose Alerts:</span>
                        <span className="font-semibold text-slate-700">
                          {rel.permissions?.receiveMissedDoseAlerts ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Low Stock Alerts:</span>
                        <span className="font-semibold text-slate-700">
                          {rel.permissions?.receiveLowStockAlerts ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/60">
                    <button
                      onClick={() => handleOpenPermissions(rel)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700"
                    >
                      <Settings2 className="w-4 h-4" />
                      Edit Consent & Permissions
                    </button>
                    <button
                      onClick={() => handleUnlink(rel._id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Unlink Caregiver"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Permissions Modal */}
      {selectedRel && (
        <Modal
          isOpen={permissionsModalOpen}
          onClose={() => setPermissionsModalOpen(false)}
          title={`Manage Consent for ${selectedRel.caregiverId?.name || selectedRel.invitedEmail}`}
        >
          <form onSubmit={handleSaveConsent} className="space-y-4">
            {/* Overall Consent Toggle */}
            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-bold text-sm text-[#172554] block">
                    Overall Patient Consent
                  </span>
                  <span className="text-xs text-blue-900/80">
                    When disabled, all data access and notification alerts for this caregiver are immediately halted.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedRel.patientConsentGranted}
                  onChange={(e) =>
                    setSelectedRel({ ...selectedRel, patientConsentGranted: e.target.checked })
                  }
                  className="w-5 h-5 text-brand-600 rounded"
                />
              </label>
            </div>

            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Granular Permissions
              </h4>

              <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    View Medication Schedules
                  </span>
                  <span className="text-xs text-slate-400">
                    Allows caregiver to view medicine list, dose timings, and dosage forms.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedRel.permissions?.viewSchedules}
                  onChange={(e) =>
                    setSelectedRel({
                      ...selectedRel,
                      permissions: { ...selectedRel.permissions, viewSchedules: e.target.checked },
                    })
                  }
                  className="w-4 h-4 text-brand-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    View Adherence History & Reports
                  </span>
                  <span className="text-xs text-slate-400">
                    Allows caregiver to see past taken/missed rates and charts.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedRel.permissions?.viewAdherence}
                  onChange={(e) =>
                    setSelectedRel({
                      ...selectedRel,
                      permissions: { ...selectedRel.permissions, viewAdherence: e.target.checked },
                    })
                  }
                  className="w-4 h-4 text-brand-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    Receive Missed Dose Alerts
                  </span>
                  <span className="text-xs text-slate-400">
                    Sends proactive notification if a dose is unconfirmed past grace period.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedRel.permissions?.receiveMissedDoseAlerts}
                  onChange={(e) =>
                    setSelectedRel({
                      ...selectedRel,
                      permissions: {
                        ...selectedRel.permissions,
                        receiveMissedDoseAlerts: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 text-brand-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    Receive Low Stock Alerts
                  </span>
                  <span className="text-xs text-slate-400">
                    Notifies when medicine inventory reaches low threshold.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedRel.permissions?.receiveLowStockAlerts}
                  onChange={(e) =>
                    setSelectedRel({
                      ...selectedRel,
                      permissions: {
                        ...selectedRel.permissions,
                        receiveLowStockAlerts: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 text-brand-600 rounded"
                />
              </label>
            </div>

            <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPermissionsModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConsent}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
