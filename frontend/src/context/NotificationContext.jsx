import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiClient, clearApiCache } from '../api/client';
import { useAuth } from './AuthContext';
import {
  getNotificationPermission,
  requestNotificationPermission,
  dispatchSystemNotification,
  playReminderChime
} from '../utils/pwaNotifications';
import {
  triggerScheduledDoseAlert,
  armUpcomingDoseTimers,
  clearAllScheduledTimers,
  snoozeDoseReminder,
  clearDoseSnooze,
  pruneOldReminderKeys
} from '../utils/scheduledReminderEngine';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [nextReminder, setNextReminder] = useState(null);
  const [notificationPermission, setNotificationPermission] = useState(getNotificationPermission());

  const syncInFlightRef = useRef(false);
  const pendingResyncRef = useRef(false);
  const fetchNotificationsRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const enableDeviceNotifications = useCallback(async () => {
    const perm = await requestNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      showToast('Scheduled medication reminders enabled on this device!', 'success');
    } else if (perm === 'denied') {
      showToast('Notifications blocked. Enable them in browser site settings.', 'error');
    }
    return perm;
  }, [showToast]);

  const handleNotificationAction = useCallback(
    async (action, doseId) => {
      if (!doseId) return;
      try {
        if (action === 'taken') {
          clearDoseSnooze(doseId);
          await apiClient(`/doses/${doseId}/take`, { method: 'POST' });
          clearApiCache('GET_/doses');
          showToast('Dose marked as taken! Inventory updated.', 'success');
        } else if (action === 'snooze') {
          snoozeDoseReminder(doseId, 10);
          showToast('Dose reminder snoozed for 10 minutes.', 'info');
          window.dispatchEvent(new CustomEvent('caresync:schedule-changed'));
        }
      } catch (err) {
        showToast('Could not complete dose action: ' + err.message, 'error');
      }
    },
    [showToast]
  );

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    const uid = user._id || user.uid;
    try {
      const res = await apiClient('/notifications?limit=25');
      let list = [];
      let count = 0;

      if (Array.isArray(res.data)) {
        list = res.data;
        count = list.filter((n) => !n.isRead).length;
      } else if (res.data?.notifications) {
        list = res.data.notifications;
        count = res.data.unreadCount ?? list.filter((n) => !n.isRead).length;
      }

      setNotifications(list);
      setUnreadCount(count);

      // Deliver system PWA popups for fresh incoming alerts (e.g. Caregiver missed_dose / dose_taken / low_stock)
      const poppedKey = `caresync_popped_notifs_${uid}`;
      let poppedSet;
      try {
        poppedSet = new Set(JSON.parse(localStorage.getItem(poppedKey) || '[]'));
      } catch {
        poppedSet = new Set();
      }

      const tenMinsAgo = Date.now() - 10 * 60 * 1000;
      let changed = false;

      for (const n of list) {
        const nid = n._id || n.id;
        if (!nid || n.isRead || poppedSet.has(nid)) continue;
        // Skip patient's own notif_due_ (handled directly by scheduledReminderEngine with doseId)
        if (String(nid).startsWith('notif_due_')) {
          poppedSet.add(nid);
          changed = true;
          continue;
        }
        const createdMs = n.createdAt ? new Date(n.createdAt).getTime() : 0;
        if (createdMs >= tenMinsAgo) {
          poppedSet.add(nid);
          changed = true;
          const headline =
            n.type === 'missed_dose'
              ? 'CareSync • Missed Dose Alert'
              : n.type === 'low_stock'
              ? 'CareSync • Low Stock Alert'
              : n.type === 'dose_taken'
              ? 'CareSync • Adherence Update'
              : 'CareSync • Notification';
          await dispatchSystemNotification({
            title: headline,
            body: n.message,
            url: n.type === 'missed_dose' || n.type === 'dose_taken' ? '/caregiver-dashboard' : '/notifications',
            tag: `notif_${nid}`,
            actions: []
          });
        }
      }

      if (changed) {
        try {
          const trimmed = Array.from(poppedSet).slice(-100);
          localStorage.setItem(poppedKey, JSON.stringify(trimmed));
        } catch (_) {}
      }
    } catch (_) {
      // background silent resilience
    }
  }, [isAuthenticated, user]);

  fetchNotificationsRef.current = fetchNotifications;

  const syncScheduledReminders = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    if (syncInFlightRef.current) {
      pendingResyncRef.current = true;
      return;
    }
    if (user.role !== 'patient') {
      setNextReminder(null);
      return;
    }

    syncInFlightRef.current = true;
    try {
      setNotificationPermission(getNotificationPermission());
      const res = await apiClient('/notifications/sync-reminders', { method: 'POST' });
      const { dueReminders = [], upcomingDoses = [], missedEscalated = 0 } = res.data || {};

      let triggeredAny = false;
      for (const dose of dueReminders) {
        const fired = await triggerScheduledDoseAlert(dose, {
          showToast,
          onTriggered: () => {
            triggeredAny = true;
          }
        });
        if (fired) triggeredAny = true;
      }

      const nextUpcoming = armUpcomingDoseTimers([...upcomingDoses, ...dueReminders], {
        showToast,
        onTriggered: () => {
          fetchNotificationsRef.current?.();
          syncScheduledReminders();
        }
      });

      setNextReminder(nextUpcoming);

      if (triggeredAny || missedEscalated > 0) {
        clearApiCache('GET_/notifications');
        await fetchNotificationsRef.current?.();
      }
    } catch (_) {
      // silent background resilience (e.g., offline or mock test user)
    } finally {
      syncInFlightRef.current = false;
      if (pendingResyncRef.current) {
        pendingResyncRef.current = false;
        syncScheduledReminders();
      }
    }
  }, [isAuthenticated, user, showToast]);

  // Main polling + timer lifecycle
  useEffect(() => {
    if (!isAuthenticated || !user) {
      clearAllScheduledTimers();
      setNextReminder(null);
      return;
    }

    pruneOldReminderKeys();
    fetchNotifications();
    syncScheduledReminders();

    // Check URL query action if launched directly from OS notification action button
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const action = sp.get('notifAction');
      const doseId = sp.get('doseId');
      if (action && doseId) {
        handleNotificationAction(action, doseId);
        sp.delete('notifAction');
        sp.delete('doseId');
        const cleanSearch = sp.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`);
      }
    }

    const pollInterval = setInterval(() => {
      fetchNotifications();
      syncScheduledReminders();
    }, 20000);

    const handleScheduleChanged = () => {
      syncScheduledReminders();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermission());
        fetchNotifications();
        syncScheduledReminders();
      }
    };

    const handleSwMessage = (event) => {
      if (event.data?.type === 'NOTIFICATION_ACTION') {
        handleNotificationAction(event.data.action, event.data.doseId);
      } else if (event.data?.type === 'CHECK_DUE_REMINDERS') {
        syncScheduledReminders();
      }
    };

    window.addEventListener('caresync:schedule-changed', handleScheduleChanged);
    document.addEventListener('visibilitychange', handleVisibility);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      clearInterval(pollInterval);
      clearAllScheduledTimers();
      window.removeEventListener('caresync:schedule-changed', handleScheduleChanged);
      document.removeEventListener('visibilitychange', handleVisibility);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [isAuthenticated, user, fetchNotifications, syncScheduledReminders, handleNotificationAction]);

  const markAsRead = async (id) => {
    try {
      await apiClient(`/notifications/${id}/read`, { method: 'PUT' });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id || n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      showToast('Could not mark notification as read', 'error');
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiClient('/notifications/read-all', { method: 'PUT' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      showToast('Failed to mark all as read', 'error');
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        nextReminder,
        notificationPermission,
        enableDeviceNotifications,
        syncScheduledReminders,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        showToast,
        playReminderChime
      }}
    >
      {children}
      {/* Toast notifications container */}
      <div className="fixed bottom-20 right-4 sm:right-6 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-semibold transition-all transform duration-300 animate-slide-up flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : toast.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-white text-slate-800 border-slate-200 shadow-slate-900/10'
            }`}
          >
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};
