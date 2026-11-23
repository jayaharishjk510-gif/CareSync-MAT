import React, { useState } from 'react';
import { Bell, CheckCircle2, AlertCircle, X, ExternalLink, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { usePwaInstall } from '../../context/PwaInstallContext';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export const AppHeader = () => {
  const { user } = useAuth();
  const { notifications = [], unreadCount = 0, markAsRead, markAllAsRead } = useNotification();
  const { isInstalled, promptInstall } = usePwaInstall();
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-blue-100/60 transition-all">
        <div className="max-w-md sm:max-w-xl md:max-w-2xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo & Brand title */}
          <Link to="/" className="group hover:opacity-95 transition-opacity">
            <BrandLogo size="md" className="group-hover:scale-105 transition-transform" />
          </Link>

          {/* Right Action: Install, Notifications & Avatar */}
          <div className="flex items-center gap-2">
            {!isInstalled && (
              <button
                type="button"
                onClick={promptInstall}
                className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                title="Install CareSync App"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-xl text-slate-500 hover:text-[#172554] hover:bg-blue-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white animate-pulse" />
              )}
            </button>

            <Link
              to="/profile"
              className="w-8 h-8 rounded-full bg-blue-100 text-[#2563EB] font-bold text-xs flex items-center justify-center border border-blue-200 hover:ring-2 hover:ring-blue-400/40 transition-all"
              title={user?.name || 'My Profile'}
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </Link>
          </div>
        </div>
      </header>

      {/* Notifications Drawer / Dropdown */}
      {showNotifications && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end" onClick={() => setShowNotifications(false)}>
          <div
            className="w-full max-w-sm bg-white h-full shadow-2xl flex flex-col p-4 animate-slide-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#2563EB]" />
                <h3 className="font-bold text-sm text-[#172554]">
                  Notifications {unreadCount > 0 && `(${unreadCount})`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  onClick={() => setShowNotifications(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 py-2">
              {notifications.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => markAsRead(n._id)}
                    className={`p-3 rounded-xl transition-colors cursor-pointer text-xs ${
                      n.isRead ? 'opacity-70 bg-white' : 'bg-blue-50/50 font-medium'
                    }`}
                  >
                    <p className="text-slate-800 leading-relaxed">{n.message}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-100">
              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                View Full Audit History
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

