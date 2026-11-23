import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { PwaInstallProvider } from './context/PwaInstallContext';
import { Layout } from './components/common/Layout';
import { PwaInstallPrompt } from './components/common/PwaInstallPrompt';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageSkeletonLoader } from './components/common/PageSkeletonLoader';

// Route-level code-splitting with React.lazy
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const PatientDashboard = lazy(() => import('./pages/PatientDashboard').then(m => ({ default: m.PatientDashboard })));
const MedicationsPage = lazy(() => import('./pages/MedicationsPage').then(m => ({ default: m.MedicationsPage })));
const MedicationFormPage = lazy(() => import('./pages/MedicationFormPage').then(m => ({ default: m.MedicationFormPage })));
const SchedulesPage = lazy(() => import('./pages/SchedulesPage').then(m => ({ default: m.SchedulesPage })));
const TodayDosesPage = lazy(() => import('./pages/TodayDosesPage').then(m => ({ default: m.TodayDosesPage })));
const DoseHistoryPage = lazy(() => import('./pages/DoseHistoryPage').then(m => ({ default: m.DoseHistoryPage })));
const StockManagementPage = lazy(() => import('./pages/StockManagementPage').then(m => ({ default: m.StockManagementPage })));
const CaregiversPage = lazy(() => import('./pages/CaregiversPage').then(m => ({ default: m.CaregiversPage })));
const CaregiverDashboard = lazy(() => import('./pages/CaregiverDashboard').then(m => ({ default: m.CaregiverDashboard })));
const NotificationHistoryPage = lazy(() => import('./pages/NotificationHistoryPage').then(m => ({ default: m.NotificationHistoryPage })));
const ProfileSettingsPage = lazy(() => import('./pages/ProfileSettingsPage').then(m => ({ default: m.ProfileSettingsPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const DataDeletionPage = lazy(() => import('./pages/DataDeletionPage').then(m => ({ default: m.DataDeletionPage })));
const LinkedAccountsPage = lazy(() => import('./pages/LinkedAccountsPage').then(m => ({ default: m.LinkedAccountsPage })));

// Prefetch core chunks on idle so tab changes are instant
const prefetchCorePages = () => {
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      import('./pages/TodayDosesPage');
      import('./pages/CaregiversPage');
      import('./pages/DoseHistoryPage');
    });
  }
};

// Smart root redirector: Opens dashboard if logged in, otherwise opens Login screen
const RoleRedirect = () => {
  const { isAuthenticated, isPatient, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={isPatient ? '/dashboard' : '/caregiver-dashboard'} replace />;
};

// Redirects already authenticated users away from Login / Register
const PublicAuthRoute = ({ children }) => {
  const { isAuthenticated, isPatient, loading } = useAuth();
  if (loading) return null;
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
