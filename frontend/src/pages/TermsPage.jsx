import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, Shield, AlertTriangle, Mail } from 'lucide-react';

export const TermsPage = () => {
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
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Terms & Conditions</h1>
          <p className="text-xs text-slate-500 font-medium">Last Updated: October 31, 2026</p>
        </div>
      </div>

      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-100 shadow-xs space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700">
        {/* Intro */}
        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2563EB]" />
            1. Agreement to Terms
          </h2>
          <p>
            Welcome to CareSync ("CareSync & CareLink"). By registering an account, accessing, or using our medication tracking and caregiver collaboration application, you agree to be bound by these Terms & Conditions.
          </p>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            {/* TODO: Legal counsel to review binding arbitration and dispute resolution clauses */}
            <strong>[TODO: Legal Review]</strong> Replace with finalized jurisdiction-specific governing law and dispute arbitration provisions.
          </div>
        </section>

        {/* Medical Disclaimer */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            2. Medical Disclaimer (Not Medical Advice)
          </h2>
          <p>
            CareSync is an adherence tracking and reminder utility only. CareSync is <strong>NOT a licensed medical provider</strong>, emergency dispatch service, or pharmacy. Always consult your qualified physician or healthcare professional regarding prescription decisions, dosages, or adverse reactions. In an emergency, contact your local emergency services immediately.
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            {/* TODO: Add jurisdiction-specific medical device disclaimer (FDA / CE Mark exemptions) */}
            <strong>[TODO: Medical Device Exemption]</strong> Confirm regulatory compliance under FDA Mobile Medical Applications guidance and EU MDR software qualification.
          </div>
        </section>

        {/* Data Collected */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554]">
            3. Data Collected & Account Registration
          </h2>
          <p>
            To provide scheduled reminders and caregiver notifications, we collect your name, email, optional phone number, medication names, dosages, schedules, and adherence confirmation logs.
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            {/* TODO: Finalize detailed schedule of personal health information (PHI) data items */}
            <strong>[TODO: PHI Schedule]</strong> Enumerate complete list of collected health data items and third-party authentication telemetry.
          </div>
        </section>

        {/* Caregiver Linking & Consent */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554]">
            4. Caregiver Authorization & QR Linking
          </h2>
          <p>
            When you link a caregiver via email invitation or QR code scanning, you explicitly grant that caregiver permission to view your medication schedules, adherence statuses, and low-stock warnings. You retain full control to revoke caregiver access at any time via the Linked Accounts menu.
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            {/* TODO: Clarify caregiver liability limits and proxy consent for dependent minors/elders */}
            <strong>[TODO: Proxy Consent & Caregiver Liability]</strong> Add explicit language covering legal guardians, power of attorney, and proxy patient consent.
          </div>
        </section>

        {/* Data Retention & Rights */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554]">
            5. Data Retention & Account Deletion
          </h2>
          <p>
            Your health data is retained as long as your account remains active. You have the right to request full erasure of your account, prescription logs, and caregiver links at any time through our{' '}
            <Link to="/data-deletion" className="text-[#2563EB] font-bold hover:underline">
              Data Deletion Request Page
            </Link>
            .
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            {/* TODO: Legal to specify statutory retention requirements for pharmacy audit logs */}
            <strong>[TODO: Retention Period]</strong> Specify statutory maximum retention windows for prescription refill logs and notification audit trails.
          </div>
        </section>

        {/* Contact Email */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-base font-extrabold text-[#172554] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#2563EB]" />
            6. Contact & Legal Notices
          </h2>
          <p>
            For questions or legal inquiries regarding these Terms, contact our compliance team:
          </p>
          <p className="font-semibold text-[#2563EB]">
            legal@caresync-health.com
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            {/* TODO: Insert registered business entity name and official physical headquarters address */}
            <strong>[TODO: Corporate Entity Details]</strong> Provide company legal registration number, registered office address, and designated data protection officer (DPO).
          </div>
        </section>
      </div>
    </div>
  );
};

export default TermsPage;

