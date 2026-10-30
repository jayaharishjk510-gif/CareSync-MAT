import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  Pill,
  Clock,
  LineChart,
  PackageCheck,
  Users,
  Bell,
  Settings,
  HeartPulse,
  UserCheck,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const Sidebar = ({ mobileOpen, setMobileOpen }) => {
  const { user, isPatient, isCaregiver } = useAuth();
  const { unreadCount } = useNotification();

  const patientNavItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: "Today's Doses", path: '/today', icon: CalendarCheck },
    { name: 'Medications', path: '/medications', icon: Pill },
    { name: 'Schedules', path: '/schedules', icon: Clock },
    { name: 'Dose History & Adherence', path: '/history', icon: LineChart },
    { name: 'Stock & Refills', path: '/stock', icon: PackageCheck },
    { name: 'Caregivers & Consent', path: '/caregivers', icon: Users },
    { name: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount },
    { name: 'Profile & Settings', path: '/profile', icon: Settings },
  ];

  const caregiverNavItems = [
    { name: 'Caregiver Dashboard', path: '/caregiver-dashboard', icon: LayoutDashboard },
    { name: 'Patient Schedules & Doses', path: '/today', icon: CalendarCheck },
    { name: 'Adherence Reports', path: '/history', icon: LineChart },
    { name: 'Stock Monitoring', path: '/stock', icon: PackageCheck },
    { name: 'Caregiver Invitations', path: '/caregivers', icon: UserCheck },
    { name: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount },
    { name: 'Profile & Settings', path: '/profile', icon: Settings },
  ];

  const navItems = isPatient ? patientNavItems : caregiverNavItems;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-white border-r border-slate-100 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-blue-100/60">
          <img
            src="/logo-emblem.png"
            alt="CareSync Logo"
            className="w-10 h-10 rounded-xl object-contain shadow-sm border border-blue-100 bg-white p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-extrabold text-lg tracking-tight leading-none">
              <span className="text-[#172554]">Care</span>
              <span className="text-[#2563EB]">Sync</span>
            </h1>
            <span className="text-[10px] font-semibold text-[#2563EB] uppercase tracking-wider block mt-1">
              {isPatient ? 'Patient Portal' : 'Caregiver Portal'}
            </span>
          </div>
        </div>

        {/* User Card */}
        <div className="p-4 mx-3 my-3 rounded-xl bg-[#EFF6FF] border border-blue-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-100 text-[#2563EB] font-bold flex items-center justify-center text-sm">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#172554] truncate">{user?.name}</p>
              <p className="text-xs text-blue-600/75 truncate capitalize">{user?.role}</p>
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-[#2563EB] font-bold shadow-sm shadow-blue-100'
                      : 'text-slate-600 hover:text-[#172554] hover:bg-blue-50/50'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </div>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500 text-white animate-pulse">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer info banner */}
        <div className="p-4 border-t border-blue-100/60 text-xs text-slate-400">
          <p className="font-medium text-[#172554]">CareSync Health v1.0</p>
          <p className="mt-0.5 text-slate-500">Family Medication & Adherence</p>
        </div>
      </aside>
    </>
  );
};
