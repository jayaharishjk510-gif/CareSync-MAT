import React, { useState, useEffect } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  Mail,
  MessageSquare,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useNotification } from '../context/NotificationContext';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { formatDisplayDate } from '../utils/dateUtils';
import { sendPwaTestNotification } from '../utils/pwaNotifications';

export const NotificationHistoryPage = () => {
  const { showToast } = useNotification();
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({});
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);

  const handleSendTestNotification = async () => {
    setTestingNotif(true);
    try {
      const res = await sendPwaTestNotification({
        title: 'CareSync • Dose Reminder',
        body: 'Time to take Paracetamol 500mg (1 tablet • After Breakfast)',
        url: '/today',
        tag: 'caresync-pwa-test'
      });
      if (res.success) {
        showToast('PWA test notification sent to your device!', 'success');
        // Refresh notifications to display in history
        setTimeout(() => {
          fetchHistory();
        }, 600);
      } else {
        showToast(res.message, 'error');
      }
    } catch (err) {
      showToast('Notification failed: ' + err.message, 'error');
    } finally {
      setTestingNotif(false);
    }
  };

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await apiClient(
        `/notifications?page=${page}&limit=12${unreadOnly ? '&unreadOnly=true' : ''}`
      );
      setNotifications(res.data?.notifications || []);
      setPagination(res.data?.pagination || {});
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      showToast('Error loading notification logs: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [page, unreadOnly]);

  const handleMarkAsRead = async (id) => {
    try {
      await apiClient(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id || n.id === id ? { ...n, isRead: true, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      showToast('Marked as read', 'success');
    } catch (err) {
      showToast('Failed to update: ' + err.message, 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient('/notifications/mark-all-read', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      showToast('Error marking all as read: ' + err.message, 'error');
    }
  };

  if (loading && notifications.length === 0) {
    return <LoadingSpinner fullPage label="Loading notification audit logs..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Notification History</h1>
          <p className="text-sm text-slate-500">
            Complete audit trail of reminders, missed-dose caregiver alerts, and stock warnings
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleSendTestNotification}
            disabled={testingNotif}
            className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] font-bold text-xs shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-60"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Send Test Notification</span>
          </button>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition-all"
            >
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            setUnreadOnly(false);
            setPage(1);
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${!unreadOnly
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
        >
          All Notifications
        </button>
        <button
          onClick={() => {
            setUnreadOnly(true);
            setPage(1);
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${unreadOnly
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
        >
          Unread Only {unreadCount > 0 && `(${unreadCount})`}
        </button>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Alerts triggered by due doses or caregiver events will appear here in chronological order."
        />
      ) : (
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-3">
          {notifications.map((item) => {
            const isUnread = !item.isRead && !item.read;
            const isMissed = item.type === 'missed_dose' || item.type === 'missed';
            const isStock = item.type === 'low_stock';
            const isInv = item.type === 'invitation';
            const timestamp = item.createdAt || item.sentAt || new Date().toISOString();

            return (
              <div
                key={item._id || item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${isUnread
                    ? 'bg-blue-50/50 border-blue-200'
                    : 'bg-white border-slate-100 hover:bg-slate-50/50'
                  }`}
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 ${isMissed
                        ? 'bg-rose-100 text-rose-700'
                        : isStock
                          ? 'bg-amber-100 text-amber-700'
                          : isInv
                            ? 'bg-blue-100 text-[#2563EB]'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                  >
                    {isMissed ? (
                      <AlertCircle className="w-5 h-5" />
                    ) : isStock ? (
                      <AlertCircle className="w-5 h-5" />
                    ) : isInv ? (
                      <Bell className="w-5 h-5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        {item.type.replace('_', ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                        {item.channel === 'email' ? (
                          <Mail className="w-3 h-3" />
                        ) : item.channel === 'sms' ? (
                          <MessageSquare className="w-3 h-3" />
                        ) : (
                          <Bell className="w-3 h-3" />
                        )}
                        {(item.channel || 'IN_APP').toUpperCase()}
                      </span>
                      <Badge variant={item.status === 'delivered' ? 'taken' : 'pending'}>
                        {(item.status || 'DELIVERED').toUpperCase()}
                      </Badge>
                    </div>

                    <p className="mt-1 text-sm font-semibold text-slate-800 leading-snug">
                      {item.message}
                    </p>

                    <div className="mt-1 text-xs text-slate-400 flex items-center gap-2">
                      <span>{formatDisplayDate(timestamp)}</span>
                      <span>•</span>
                      <span>
                        {new Date(timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {item.patientId?.name && (
                        <>
                          <span>•</span>
                          <span>Patient: {item.patientId.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  {isUnread && (
                    <button
                      onClick={() => handleMarkAsRead(item._id || item.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-semibold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Pagination controls */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500">
              <span>
                Page {pagination.page} of {pagination.pages}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
