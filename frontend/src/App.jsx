import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { Layout } from './components/common/Layout';
import { PwaInstallPrompt } from './components/common/PwaInstallPrompt';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { MedicationsPage } from './pages/MedicationsPage';
import { MedicationFormPage } from './pages/MedicationFormPage';
import { SchedulesPage } from './pages/SchedulesPage';
import { TodayDosesPage } from './pages/TodayDosesPage';
import { DoseHistoryPage } from './pages/DoseHistoryPage';
import { StockManagementPage } from './pages/StockManagementPage';
import { CaregiversPage } from './pages/CaregiversPage';
import { CaregiverDashboard } from './pages/CaregiverDashboard';
import { NotificationHistoryPage } from './pages/NotificationHistoryPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

// Smart root redirector based on authenticated user's role
const RoleRedirect = () => {
  const { isAuthenticated, isPatient, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={isPatient ? '/dashboard' : '/caregiver-dashboard'} replace />;
};

export const App = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <PwaInstallPrompt />
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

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

                {/* Caregiver network & consent */}
                <Route path="/caregivers" element={<CaregiversPage />} />

                {/* Audit logs & profile */}
                <Route path="/notifications" element={<NotificationHistoryPage />} />
                <Route path="/profile" element={<ProfileSettingsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
