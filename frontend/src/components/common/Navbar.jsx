import React, { useState } from 'react';
import { Menu, Bell, LogOut, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { Link, useNavigate } from 'react-router-dom';

export const Navbar = ({ setMobileOpen }) => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotification();
  const [showNotifications, setShowNotifications] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-blue-100/70 flex items-center justify-between px-4 sm:px-6">
      {/* Mobile toggle & Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-xl text-slate-500 hover:text-[#172554] hover:bg-blue-50 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 lg:hidden">
          <img
            src="/logo-emblem.png"
            alt="CareSync"
            className="w-8 h-8 rounded-lg object-contain border border-blue-100 bg-white p-0.5 shadow-xs"
          />
          <span className="font-extrabold text-base tracking-tight leading-none">
            <span className="text-[#172554]">Care</span>
            <span className="text-[#2563EB]">Sync</span>
          </span>
        </div>
        <span className="text-sm font-semibold text-slate-600 hidden sm:inline-block">
          Welcome back, <span className="text-[#172554] font-bold">{user?.name}</span>
        </span>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-xl text-slate-500 hover:text-[#172554] hover:bg-blue-50 transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-blue-100 py-2 z-50 animate-scale-up">
              <div className="flex items-center justify-between px-4 py-2 border-b border-blue-100/60">
                <span className="font-bold text-sm text-[#172554]">
                  Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-blue-50/50">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <div
                      key={n._id}
                      onClick={() => markAsRead(n._id)}
                      className={`p-3.5 hover:bg-blue-50/60 cursor-pointer transition-colors flex gap-3 ${
                        !n.read ? 'bg-blue-50/70' : ''
                      }`}
                    >
                      <div className="mt-0.5">
                        {n.type === 'missed_dose' ? (
                          <AlertCircle className="w-4 h-4 text-rose-500" />
                        ) : n.type === 'low_stock' ? (
                          <AlertCircle className="w-4 h-4 text-amber-500" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[#172554] leading-snug">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          {new Date(n.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-2 border-t border-blue-100/60 text-center">
                <Link
                  to="/notifications"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  View full history
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Profile Link */}
        <Link
          to="/profile"
          className="p-2 rounded-xl text-slate-500 hover:text-[#172554] hover:bg-blue-50 transition-colors"
          title="Profile & Settings"
        >
          <User className="w-5 h-5" />
        </Link>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
};
