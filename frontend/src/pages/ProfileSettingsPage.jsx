import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  Globe,
  Save,
  Shield,
  Loader2,
  LogOut,
  Users,
  FileText,
  Trash2,
  ChevronRight,
  Pencil,
  X,
  Calendar,
  Bell,
  Send,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Download,
  Check,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { usePwaInstall } from '../context/PwaInstallContext';
import { DobPicker } from '../components/common/DobPicker';
import { formatDisplayDate } from '../utils/dateUtils';
import {
  isNotificationSupported,
  getNotificationPermission,
  sendPwaTestNotification
} from '../utils/pwaNotifications';

export const ProfileSettingsPage = () => {
  const { user, updateProfile, logout, isPatient } = useAuth();
  const {
    showToast,
    nextReminder,
    notificationPermission: ctxPermission,
    enableDeviceNotifications
  } = useNotification();
  const { isInstalled, promptInstall } = usePwaInstall();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [timeZone, setTimeZone] = useState(user?.timeZone || 'UTC');
  const [role, setRole] = useState(user?.role || 'patient');
  const [dateOfBirth, setDateOfBirth] = useState(
    user?.dateOfBirth ? user.dateOfBirth.split('T')[0] : ''
  );
  const [saving, setSaving] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(
    ctxPermission || getNotificationPermission()
  );
  const [testingNotif, setTestingNotif] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState(null);

  useEffect(() => {
    setNotificationPermission(ctxPermission || getNotificationPermission());
  }, [ctxPermission]);

  const handleTestPwaNotification = async () => {
    setTestingNotif(true);
    setNotifFeedback(null);
    try {
      const res = await sendPwaTestNotification({
        title: 'CareSync • Dose Reminder',
        body: 'Time to take Paracetamol 500mg (1 tablet • After Breakfast)',
        url: '/today',
        tag: 'caresync-pwa-test'
      });
      setNotificationPermission(getNotificationPermission());
      setNotifFeedback(res);
      if (res.success) {
        showToast('PWA test notification sent to your device!', 'success');
      } else {
        showToast(res.message, 'error');
      }
    } catch (err) {
      showToast('Notification failed: ' + err.message, 'error');
    } finally {
      setTestingNotif(false);
    }
  };

  // Sync state when user prop changes
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setTimeZone(user.timeZone || 'UTC');
      setRole(user.role || 'patient');
      setDateOfBirth(user.dateOfBirth ? user.dateOfBirth.split('T')[0] : '');
    }
  }, [user]);

  const handleCancel = () => {
    // Discard any unsaved changes and return to view mode
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setTimeZone(user?.timeZone || 'UTC');
    setRole(user?.role || 'patient');
    setDateOfBirth(user?.dateOfBirth ? user.dateOfBirth.split('T')[0] : '');
    setIsEditing(false);
  };

  const handleQuickRoleSwitch = async () => {
    const targetRole = user?.role === 'patient' ? 'caregiver' : 'patient';
    const targetLabel = targetRole === 'patient' ? 'Patient' : 'Caregiver';
    if (!window.confirm(`Switch your account role to ${targetLabel}? Your dashboard, menu, and features will update immediately.`)) {
      return;
    }
    setSwitchingRole(true);
    try {
      await updateProfile({ role: targetRole });
      showToast(`Account role switched to ${targetLabel} successfully!`, 'success');
    } catch (err) {
      showToast('Failed to switch role: ' + err.message, 'error');
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name,
        phone,
        timeZone,
        role,
        dateOfBirth: role === 'patient' ? (dateOfBirth || undefined) : undefined,
      });
      showToast(`Profile updated! Role is now ${role === 'patient' ? 'Patient' : 'Caregiver'}.`, 'success');
      setIsEditing(false);
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to sign out of CareSync?')) return;
    setSigningOut(true);
    try {
      await logout();
      showToast('Signed out successfully.', 'info');
      navigate('/login');
    } catch (err) {
      showToast('Error signing out: ' + err.message, 'error');
      setSigningOut(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5 animate-fade-in pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-[#172554] tracking-tight">
          Profile & Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-medium">
          Manage your account information, care network, and preferences
        </p>
      </div>

      {/* Account Info Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100 flex-wrap">
          <div className="flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.name || 'User'}
                className="w-14 h-14 rounded-2xl object-cover border border-blue-200 shadow-xs shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-blue-100 text-[#2563EB] font-black text-xl flex items-center justify-center border border-blue-200 shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-[#172554] truncate">
                  {user?.name || 'User'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] text-[10px] font-bold uppercase tracking-wider border border-blue-100">
                  {user?.role || 'Patient'}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">{user?.email}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Member since {formatDisplayDate(user?.createdAt || Date.now())}
              </p>
            </div>
          </div>

          {/* Edit trigger button when in read-only view */}
          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] font-bold text-xs shadow-2xs transition-all flex items-center gap-1.5 shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {/* View-First Mode (Read-only text) */}
        {!isEditing ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Full Name
                </span>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{user?.name || 'Not provided'}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Email Address
                </span>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554] truncate">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">{user?.email || 'Not provided'}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Phone Number
                </span>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{user?.phone || 'Not provided'}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Time Zone
                </span>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{user?.timeZone || 'UTC'}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Account Role
                </span>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                    <Shield className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="capitalize">{user?.role || 'Patient'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline"
                  >
                    Change
                  </button>
                </div>
              </div>

              {isPatient && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Date of Birth
                  </span>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      {user?.dateOfBirth ? formatDisplayDate(user.dateOfBirth) : 'Not provided'}
                      {user?.dateOfBirth && (
                        <span className="text-xs text-slate-400 font-normal ml-1.5">(DD/MM/YYYY)</span>
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Role Switch Banner */}
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-bold text-[#172554] flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Wrong role selected during signup?</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Currently active as a <strong className="capitalize text-slate-700">{user?.role || 'patient'}</strong>.
                  You can switch to {user?.role === 'patient' ? 'Caregiver' : 'Patient'} anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={handleQuickRoleSwitch}
                disabled={switchingRole}
                className="px-4 py-2 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-[#2563EB] font-bold text-xs shadow-2xs transition-all flex items-center justify-center gap-1.5 shrink-0 active:scale-98"
              >
                {switchingRole ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Switch to {user?.role === 'patient' ? 'Caregiver' : 'Patient'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Edit Mode (Editable input fields with Save & Cancel) */
          <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in">
            {/* Account Role Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Account Role
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('patient')}
                  className={`p-3 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    role === 'patient'
                      ? 'bg-blue-50/80 border-[#2563EB] ring-2 ring-[#2563EB]/20'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      role === 'patient' ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#172554]">
                      <span>Patient</span>
                      {role === 'patient' && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      Track personal medications & doses
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('caregiver')}
                  className={`p-3 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    role === 'caregiver'
                      ? 'bg-blue-50/80 border-[#2563EB] ring-2 ring-[#2563EB]/20'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      role === 'caregiver' ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#172554]">
                      <span>Caregiver</span>
                      {role === 'caregiver' && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      Monitor family members & adherence
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address (Account ID)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Time Zone
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Native Date of Birth Picker (Shown when role is Patient) */}
            {role === 'patient' && (
              <div className="pt-1">
                <DobPicker
                  value={dateOfBirth}
                  onChange={setDateOfBirth}
                  label="Date of Birth"
                />
              </div>
            )}

            <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs sm:text-sm transition-colors flex items-center gap-1.5"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>
          </form>
        )}
      </div>

      {/* PWA & Push Notifications Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-4">
        <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#172554] flex items-center gap-2">
                <span>PWA & Device Notifications</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time dose alarms and refill reminders delivered to your mobile lock screen
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
              notificationPermission === 'granted'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : notificationPermission === 'denied'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {notificationPermission === 'granted'
              ? 'Active & Allowed'
              : notificationPermission === 'denied'
              ? 'Blocked in Browser'
              : 'Permission Needed'}
          </span>
        </div>

        {/* PWA App Installation status & trigger */}
        <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#2563EB]" />
              <p className="font-bold text-slate-800">
                {isInstalled ? 'CareSync Installed' : 'Install CareSync App'}
              </p>
              {isInstalled && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Standalone Mode</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isInstalled
                ? 'CareSync is running as an installed standalone application on this device.'
                : 'Add CareSync to your home screen or desktop for fast one-tap launch and offline support.'}
            </p>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={promptInstall}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 active:scale-98"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <span>Scheduled Dose Alarms & Test</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {nextReminder
                ? `Next scheduled alarm: ${nextReminder.medicationId?.name || 'Medication'} at ${new Date(
                    nextReminder.triggerAtMs || nextReminder.scheduledTime
                  ).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                : 'Triggers reminders automatically at scheduled times and sends test alarms with "Mark Taken" & "Snooze".'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {isNotificationSupported() && notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={enableDeviceNotifications}
                className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs shadow-2xs transition-all"
              >
                Enable Reminders
              </button>
            )}
            <button
              type="button"
              onClick={handleTestPwaNotification}
              disabled={testingNotif}
              className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 active:scale-98 disabled:opacity-60"
            >
              {testingNotif ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Send Test Notification</span>
            </button>
          </div>
        </div>

        {notifFeedback && (
          <div
            className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
              notifFeedback.success
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {notifFeedback.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notifFeedback.message}</span>
          </div>
        )}
      </div>

      {/* Linked Accounts Shortcut Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-3">
        <h3 className="font-extrabold text-sm text-[#172554] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#2563EB]" />
          Caregiver & Patient Connections
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Manage your linked family members, view QR connection codes, or scan to connect new caregivers.
        </p>
        <Link
          to="/linked-accounts"
          className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50/50 hover:bg-blue-50 border border-blue-100 text-xs font-bold text-[#2563EB] transition-colors group"
        >
          <span>View Linked Accounts & QR Code</span>
          <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Legal & Compliance Section */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-3">
        <h3 className="font-extrabold text-sm text-[#172554] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#2563EB]" />
          Legal & Privacy
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          CareSync protects your healthcare records with end-to-end security and full data sovereignty.
        </p>

        <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden text-xs">
          <Link
            to="/terms"
            className="flex items-center justify-between p-3.5 hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-slate-400" />
              <span>Terms & Conditions</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            to="/privacy"
            className="flex items-center justify-between p-3.5 hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-slate-400" />
              <span>Privacy Policy</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            to="/data-deletion"
            className="flex items-center justify-between p-3.5 hover:bg-rose-50/50 text-rose-700 font-semibold transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Trash2 className="w-4 h-4 text-rose-500" />
              <span>Request Data Deletion (GDPR / CCPA)</span>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-400" />
          </Link>
        </div>
      </div>

      {/* Account Sign Out */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-100 shadow-xs">
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="w-full py-3 px-4 rounded-2xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-rose-700 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2"
        >
          {signingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
          Sign Out of Account
        </button>
      </div>
    </div>
  );
};

export default ProfileSettingsPage;
