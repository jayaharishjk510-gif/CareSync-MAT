import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Trash2, CheckCircle2, AlertTriangle, Loader2, ShieldAlert, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { apiClient } from '../api/client';

export const DataDeletionPage = () => {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [email, setEmail] = useState(user?.email || '');
  const [reason, setReason] = useState('Account cleanup');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Please provide a valid account email.');
      return;
    }

    if (!confirmed) {
      setError('Please acknowledge the data deletion consequences before proceeding.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient('/data-deletion', {
        method: 'POST',
        body: JSON.stringify({
          email,
          reason: `${reason}${additionalNotes ? `: ${additionalNotes}` : ''}`
        }),
      });

      setSubmittedData(res.data);
      showToast('Data deletion request submitted successfully.', 'success');
    } catch (err) {
      setError(err.message || 'Failed to submit deletion request.');
      showToast('Error: ' + err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 pb-16 animate-fade-in text-[#172554]">
      {/* Header */}
      <div className="flex items-center gap-3 pt-2">
        <Link
          to={-1}
          className="p-2 rounded-2xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
          aria-label="Go Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Request Data Deletion</h1>
          <p className="text-xs text-slate-500 font-medium">Right to Erasure (GDPR Article 17 & CCPA)</p>
        </div>
      </div>

      {submittedData ? (
        /* Confirmation Screen */
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-emerald-200 shadow-sm space-y-5 text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-slate-900">Deletion Request Received</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
              We have scheduled your personal profile, medication schedules, adherence history, and caregiver associations for permanent erasure.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">Request ID:</span>
              <span className="font-mono font-bold text-slate-800">{submittedData._id || submittedData.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Account Email:</span>
              <span className="font-semibold text-slate-800">{email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status:</span>
              <span className="font-bold text-emerald-700 uppercase">Pending Processing (30 Days)</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            A confirmation receipt has been logged. If you change your mind, contact{' '}
            <span className="text-[#2563EB] font-semibold">privacy@caresync-health.com</span> within 7 days.
          </p>

          <div className="pt-2">
            <Link
              to="/home"
              className="inline-block px-6 py-2.5 rounded-xl bg-[#2563EB] text-white font-bold text-xs shadow-xs hover:bg-blue-700 transition-colors"
            >
              Return to CareSync
            </Link>
          </div>
        </div>
      ) : (
        /* Deletion Form */
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-6">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Permanent Deletion Notice</span>
            </div>
            <p className="text-[11px] text-amber-800/90 leading-relaxed">
              Submitting this request will permanently remove your medication schedules, adherence history, stock refills, caregiver permissions, and account credentials. This action cannot be undone once processed.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Account Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Primary Reason for Leaving
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800 bg-white"
              >
                <option value="No longer need medication tracking">No longer need medication tracking</option>
                <option value="Privacy and data protection concerns">Privacy and data protection concerns</option>
                <option value="Switching to a different healthcare tool">Switching to a different healthcare tool</option>
                <option value="Account cleanup / Testing">Account cleanup / Testing</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Additional Comments (Optional)
              </label>
              <textarea
                rows={3}
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="Any details or feedback you would like to share..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
              />
            </div>

            {/* Acknowledgment Checkbox */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-rose-50/50 border border-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300"
                />
                <span className="text-xs text-rose-900 leading-snug">
                  I understand that this request will permanently erase all my prescriptions, adherence history, and caregiver links within 30 days.
                </span>
              </label>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Submit Deletion Request
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DataDeletionPage;

