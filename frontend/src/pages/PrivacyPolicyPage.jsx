import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, Lock, Eye, Trash2, Mail, CheckCircle2 } from 'lucide-react';

export const PrivacyPolicyPage = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16 animate-fade-in text-[#172554]">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-2">
        <Link
          to={-1}
          className="p-2 rounded-2xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
          aria-label="Go Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Privacy Policy</h1>
          <p className="text-xs text-slate-500 font-medium">Last Updated: October 31, 2026</p>
        </div>
      </div>

      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700">
        {/* Overview */}
        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#2563EB]" />
            1. Commitment to Health Data Privacy
          </h2>
          <p>
            CareSync ("we", "us", or "our") is dedicated to safeguarding your personal and medical information. This Privacy Policy details what data we collect, how it is used to deliver medication tracking and caregiver alerts, and how you retain complete control over your data.
          </p>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            <strong>[TODO: Legal Review]</strong> Confirm applicability of HIPAA Business Associate Agreements (BAA) and GDPR cross-border transfer mechanisms (Standard Contractual Clauses).
          </div>
        </section>

        {/* Data Collected */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#2563EB]" />
            2. Data We Collect
          </h2>
          <p>We collect the following categories of information to provide the CareSync service:</p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li><strong>Account Details:</strong> Name, email address, password hash, role (patient or caregiver), phone number, and optional date of birth.</li>
            <li><strong>Medication & Prescription Data:</strong> Medicine names, dosages, unit formats (tablets, capsules), dosing times, frequencies, start/end dates, and prescribing physician names.</li>
            <li><strong>Adherence Logs:</strong> Timestamps when doses are confirmed, missed, or upcoming.</li>
            <li><strong>Care Network Links:</strong> Encrypted relationships linking patients with authorized caregivers via email invitation or short-lived QR codes.</li>
          </ul>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <strong>[TODO: Data Inventory]</strong> Audit and list all automated analytics telemetry, crash reporting, and device push notification tokens.
          </div>
        </section>

        {/* How Data is Used */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554]">
            3. How We Use Your Data
          </h2>
          <p>Your health data is used strictly for:</p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li>Generating timely dose notifications and reminders.</li>
            <li>Sharing adherence updates and missed-dose alerts with your authorized caregivers.</li>
            <li>Monitoring medication inventory and notifying you when stock is running low.</li>
            <li>Providing 7-day and monthly adherence trends to help you stay consistent.</li>
          </ul>
          <p className="font-semibold text-[#172554]">
            We NEVER sell your personal or healthcare information to pharmaceutical advertisers, data brokers, or third parties.
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <strong>[TODO: Commercial Use Prohibition]</strong> Add formal legal representation certifying non-monetization of protected health data.
          </div>
        </section>

        {/* Data Retention Period */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554]">
            4. Data Retention Period
          </h2>
          <p>
            Your records are stored securely in Google Cloud Firestore for as long as your account remains active. If you submit an account deletion request, your health records, adherence logs, and caregiver links will be permanently deleted within 30 calendar days.
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <strong>[TODO: Retention Period]</strong> Finalize policy on anonymized aggregate metrics for clinical adherence research.
          </div>
        </section>

        {/* User Rights */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            5. Your Privacy Rights (GDPR / CCPA / HIPAA)
          </h2>
          <p>Under applicable privacy laws, you have the right to:</p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li><strong>Access & Portability:</strong> Request an export of all your prescriptions and dose history.</li>
            <li><strong>Rectification:</strong> Edit and correct any inaccurate profile or medical information.</li>
            <li><strong>Revoke Consent:</strong> Unlink any caregiver at any time with immediate effect.</li>
            <li><strong>Erasure (Right to be Forgotten):</strong> Permanently delete your personal profile and medical data.</li>
          </ul>
          <div className="pt-1">
            <Link
              to="/data-deletion"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs hover:bg-rose-100 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Submit Data Deletion Request
            </Link>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <strong>[TODO: Jurisdiction Rights]</strong> Include California Consumer Privacy Act (CCPA) notice at collection and EU GDPR lead supervisory authority contact.
          </div>
        </section>

        {/* Contact Email */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#2563EB]" />
            6. Contact Our Data Protection Officer (DPO)
          </h2>
          <p>
            If you have questions, concerns, or requests regarding this Privacy Policy or your healthcare data rights, please contact:
          </p>
          <p className="font-semibold text-[#2563EB]">
            privacy@caresync-health.com
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <strong>[TODO: DPO Contact]</strong> Provide official physical address and contact phone number of the Data Protection Officer.
          </div>
        </section>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;

