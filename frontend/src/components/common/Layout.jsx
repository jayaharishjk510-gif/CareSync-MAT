import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';
import { LoadingSpinner } from './LoadingSpinner';

export const Layout = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullPage label="Authenticating session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172554] flex flex-col antialiased selection:bg-blue-500 selection:text-white">
      {/* Top App Header */}
      <AppHeader />

      {/* Main Screen Container - Focused, modern, mobile-first design */}
      <main className="flex-1 w-full max-w-md sm:max-w-xl md:max-w-2xl mx-auto px-4 py-5 pb-28">
        <Outlet />
      </main>

      {/* Bottom Navigation Dock (5 clean tabs) */}
      <BottomNav />
    </div>
  );
};
