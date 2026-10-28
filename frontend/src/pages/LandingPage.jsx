import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  Pill,
  Users,
  Bell,
  LineChart,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';

export const LandingPage = () => {
  const { login, isAuthenticated, isPatient } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const handleDemoLogin = async (role) => {
    try {
      const email = role === 'patient' ? 'demo.patient@caresync.com' : 'demo.caregiver@caresync.com';
      await login(email, 'Password123!');
      showToast(`Logged in as demo ${role}`, 'success');
      navigate(role === 'patient' ? '/dashboard' : '/caregiver-dashboard');
    } catch (err) {
      showToast('Demo login failed. Make sure backend is running & seeded.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50/60 via-slate-50 to-white">
      {/* Top Navigation */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-teal-400 flex items-center justify-center text-white shadow-md shadow-brand-500/20">
            <HeartPulse className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-xl text-slate-900 tracking-tight">CareSync</span>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <Link
              to={isPatient ? '/dashboard' : '/caregiver-dashboard'}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-all shadow-sm shadow-brand-500/20 flex items-center gap-2"
            >
              Go to Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-slate-700 hover:text-slate-900 font-semibold text-sm transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-all shadow-sm shadow-brand-500/20"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-100 text-teal-800 text-xs font-bold mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          Medication Management & Caregiver Harmony
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
          Never Miss a Dose. <br />
          <span className="bg-gradient-to-r from-brand-600 to-teal-500 bg-clip-text text-transparent">
            Keep Family Connected.
          </span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
          CareSync simplifies complex medication schedules for patients while keeping loved ones
          peacefully informed with proactive adherence alerts and stock monitoring.
        </p>

        {/* CTA & Quick Demo Switcher */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/register"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-base shadow-lg shadow-brand-500/25 transition-all flex items-center justify-center gap-2"
          >
            Start Free Today
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div className="flex gap-2 w-full sm:w-auto">
            <button
              onClick={() => handleDemoLogin('patient')}
              className="flex-1 sm:flex-initial px-4 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-sm transition-colors shadow-sm"
            >
              Demo as Patient
            </button>
            <button
              onClick={() => handleDemoLogin('caregiver')}
              className="flex-1 sm:flex-initial px-4 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-sm transition-colors shadow-sm"
            >
              Demo as Caregiver
            </button>
          </div>
        </div>

        {/* Value Cards */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-4">
              <Pill className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Smart Medication Schedules</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Organize multiple doses per day, custom days of the week, dosage forms, and meal instructions seamlessly.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Family Caregiver Alerts</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Designate caregivers who receive gentle notifications if a dose is overdue past the grace period.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <LineChart className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg">Adherence & Stock Tracking</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Automatic inventory deduction on dose confirmation, low-stock warnings, and doctor-ready adherence graphs.
            </p>
          </div>
        </div>
      </section>

      {/* Safety notice banner */}
      <footer className="border-t border-slate-100 py-8 bg-white text-center text-xs text-slate-400">
        <div className="max-w-4xl mx-auto px-4">
          <p className="font-semibold text-slate-600">CareSync Health Organization Tool</p>
          <p className="mt-1">
            CareSync is a personal scheduling and organization aid, not a diagnostic or clinical prescribing platform. Always consult your healthcare provider regarding prescriptions.
          </p>
        </div>
      </footer>
    </div>
  );
};
