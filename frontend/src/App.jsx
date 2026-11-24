import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { PwaInstallProvider } from './context/PwaInstallContext';
import { Layout } from './components/common/Layout';
import { PwaInstallPrompt } from './components/common/PwaInstallPrompt';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageSkeletonLoader } from './components/common/PageSkeletonLoader';
import { LoadingSpinner } from './components/common/LoadingSpinner';

// Dynamic import with automatic retry on deploy/chunk mismatch
const lazyRetry = (importFn) =>
  lazy(async () => {
    try {
      const mod = await importFn();
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('caresync_chunk_reload');
      }
      return mod;
    } catch (error) {
      const alreadyRetried = typeof window !== 'undefined' && window.sessionStorage.getItem('caresync_chunk_reload');
      if (!alreadyRetried && typeof window !== 'undefined') {
        window.sessionStorage.setItem('caresync_chunk_reload', 'true');
        window.location.reload();
        return { default: () => null };
      }
      throw error;
    }
  });

// Route-level code-splitting with resilient lazyRetry
const LoginPage = lazyRetry(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazyRetry(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const PatientDashboard = lazyRetry(() => import('./pages/PatientDashboard').then(m => ({ default: m.PatientDashboard })));
const MedicationsPage = lazyRetry(() => import('./pages/MedicationsPage').then(m => ({ default: m.MedicationsPage })));
const MedicationFormPage = lazyRetry(() => import('./pages/MedicationFormPage').then(m => ({ default: m.MedicationFormPage })));
const SchedulesPage = lazyRetry(() => import('./pages/SchedulesPage').then(m => ({ default: m.SchedulesPage })));
const TodayDosesPage = lazyRetry(() => import('./pages/TodayDosesPage').then(m => ({ default: m.TodayDosesPage })));
const DoseHistoryPage = lazyRetry(() => import('./pages/DoseHistoryPage').then(m => ({ default: m.DoseHistoryPage })));
const StockManagementPage = lazyRetry(() => import('./pages/StockManagementPage').then(m => ({ default: m.StockManagementPage })));
const CaregiversPage = lazyRetry(() => import('./pages/CaregiversPage').then(m => ({ default: m.CaregiversPage })));
const CaregiverDashboard = lazyRetry(() => import('./pages/CaregiverDashboard').then(m => ({ default: m.CaregiverDashboard })));
const NotificationHistoryPage = lazyRetry(() => import('./pages/NotificationHistoryPage').then(m => ({ default: m.NotificationHistoryPage })));
const ProfileSettingsPage = lazyRetry(() => import('./pages/ProfileSettingsPage').then(m => ({ default: m.ProfileSettingsPage })));
const TermsPage = lazyRetry(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const PrivacyPolicyPage = lazyRetry(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const DataDeletionPage = lazyRetry(() => import('./pages/DataDeletionPage').then(m => ({ default: m.DataDeletionPage })));
const LinkedAccountsPage = lazyRetry(() => import('./pages/LinkedAccountsPage').then(m => ({ default: m.LinkedAccountsPage })));

// Prefetch core chunks on idle so tab changes are instant
const prefetchCorePages = () => {
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      import('./pages/TodayDosesPage').catch(() => {});
      import('./pages/CaregiversPage').catch(() => {});
      import('./pages/DoseHistoryPage').catch(() => {});
    });
  }
};

// Smart root redirector: Opens dashboard if logged in, otherwise opens Login screen
const RoleRedirect = () => {
  const { isAuthenticated, isPatient, loading } = useAuth();
  if (loading) return <LoadingSpinner fullPage label="Connecting to CareSync..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={isPatient ? '/dashboard' : '/caregiver-dashboard'} replace />;
};

// Redirects already authenticated users away from Login / Register
const PublicAuthRoute = ({ children }) => {
  const { isAuthenticated, isPatient, loading } = useAuth();
  if (loading) return <LoadingSpinner fullPage label="Connecting to CareSync..." />;
  if (isAuthenticated) return <Navigate to={isPatient ? '/dashboard' : '/caregiver-dashboard'} replace />;
  return children;
};

export const App = () => {
  useEffect(() => {
    prefetchCorePages();
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <PwaInstallProvider>
            <BrowserRouter>
              <PwaInstallPrompt />
              <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] p-4 flex items-center justify-center"><PageSkeletonLoader /></div>}>
                <Routes>
                  {/* Root opens directly on Login / Sign Up screen or Dashboard if already logged in */}
                  <Route path="/" element={<RoleRedirect />} />
                  <Route path="/login" element={<PublicAuthRoute><LoginPage /></PublicAuthRoute>} />
                  <Route path="/register" element={<PublicAuthRoute><RegisterPage /></PublicAuthRoute>} />
                  <Route path="/terms" element={<div className="min-h-screen bg-[#EFF6FF]/40 p-4 sm:p-6"><TermsPage /></div>} />
                  <Route path="/privacy" element={<div className="min-h-screen bg-[#EFF6FF]/40 p-4 sm:p-6"><PrivacyPolicyPage /></div>} />
                  <Route path="/data-deletion" element={<div className="min-h-screen bg-[#EFF6FF]/40 p-4 sm:p-6"><DataDeletionPage /></div>} />

                  {/* Protected routes within persistent Layout */}
                  <Route element={<Layout />}>
                    <Route path="/home" element={<RoleRedirect />} />
                    <Route path="/dashboard" element={<PatientDashboard />} />
                    <Route path="/caregiver-dashboard" element={<CaregiverDashboard />} />

                    {/* Medication & Schedule management */}
                    <Route path="/medications" element={<MedicationsPage />} />
                    <Route path="/medications/new" element={<MedicationFormPage />} />
                    <Route path="/medications/:id/edit" element={<MedicationFormPage />} />
                    <Route path="/schedules" element={<SchedulesPage />} />

                    {/* Dose adherence */}
                    <Route path="/today" element={<TodayDosesPage />} />
                    <Route path="/history" element={<DoseHistoryPage />} />

                    {/* Stock inventory */}
                    <Route path="/stock" element={<StockManagementPage />} />

                    {/* Caregiver network, QR sync & consent */}
                    <Route path="/caregivers" element={<CaregiversPage />} />
                    <Route path="/linked-accounts" element={<LinkedAccountsPage />} />

                    {/* Audit logs & profile */}
                    <Route path="/notifications" element={<NotificationHistoryPage />} />
                    <Route path="/profile" element={<ProfileSettingsPage />} />
                  </Route>

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </PwaInstallProvider>
        </NotificationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
