import { apiClient } from '../api/client';

/**
 * Checks if the current browser environment supports the Notifications and Service Worker APIs.
 * @returns {boolean}
 */
export const isNotificationSupported = () => {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator
  );
};

/**
 * Returns the current notification permission ('default', 'granted', 'denied', or 'unsupported').
 * @returns {'default' | 'granted' | 'denied' | 'unsupported'}
 */
export const getNotificationPermission = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
};

/**
 * Requests notification permission from the user.
 * @returns {Promise<'default' | 'granted' | 'denied' | 'unsupported'>}
 */
export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (error) {
    console.warn('[PWA Notification] Error requesting permission:', error);
    return Notification.permission;
  }
};

/**
 * Plays a gentle dual-tone chime using Web Audio API when a reminder fires (fails silently if blocked).
 */
export const playReminderChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.08, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.36);
    });
  } catch (_) {}
};

/**
 * Shared low-level dispatcher for native PWA Service Worker and Window Notification API.
 * Used by both test notifications and scheduled dose reminders.
 */
export const dispatchSystemNotification = async ({
  title = 'CareSync • Dose Reminder',
  body = 'You have a medication dose due now.',
  url = '/today',
  tag = 'caresync-dose-reminder',
  doseId = null,
  actions = [
    { action: 'taken', title: 'Mark Taken' },
    { action: 'snooze', title: 'Snooze 10m' }
  ]
} = {}) => {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return { dispatched: false, triggeredVia: 'none' };
  }

  const notificationOptions = {
    body,
    icon: '/logo-emblem.png',
    badge: '/favicon.png',
    tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    data: {
      url,
      doseId,
      timestamp: Date.now()
    },
    actions
  };

  let triggeredVia = 'window';

  try {
    let swShown = false;
    if ('serviceWorker' in navigator) {
      const swReadyPromise = navigator.serviceWorker.ready.catch(() => null);
      const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 1000));
      const registration = await Promise.race([swReadyPromise, timeoutPromise]);

      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, notificationOptions);
        triggeredVia = 'service-worker';
        swShown = true;
      }
    }

    if (!swShown && typeof Notification === 'function') {
      const notif = new Notification(title, notificationOptions);
      notif.onclick = () => {
        window.focus();
        if (url && window.location.pathname !== url) {
          window.location.href = url;
        }
      };
      triggeredVia = 'window';
    }
  } catch (err) {
    console.warn('[PWA Notification] SW trigger fallback to window Notification:', err);
    try {
      if (typeof Notification === 'function') {
        new Notification(title, notificationOptions);
      }
    } catch (winErr) {
      console.error('[PWA Notification] Failed to display notification:', winErr);
      return { dispatched: false, triggeredVia: 'error' };
    }
  }

  return { dispatched: true, triggeredVia };
};

/**
 * Triggers a PWA push/system notification via Service Worker or Desktop Notification API,
 * and records the event in the in-app notification center.
 *
 * @param {Object} options
 * @param {string} [options.title] - Notification headline
 * @param {string} [options.body] - Notification description
 * @param {string} [options.url] - Deep link target when notification is clicked
 * @param {string} [options.tag] - Notification grouping tag
 * @param {boolean} [options.syncWithApp=true] - Whether to record the event in the app's notification history
 * @returns {Promise<{ success: boolean, permission: string, message: string }>}
 */
export const sendPwaTestNotification = async ({
  title = 'CareSync • Dose Reminder',
  body = 'Time to take Paracetamol 500mg (1 tablet • After Breakfast)',
  url = '/today',
  tag = 'caresync-pwa-test',
  syncWithApp = true
} = {}) => {
  if (!isNotificationSupported()) {
    return {
      success: false,
      permission: 'unsupported',
      message: 'System notifications are not supported by this browser.'
    };
  }

  let currentPermission = Notification.permission;
  if (currentPermission === 'default') {
    currentPermission = await requestNotificationPermission();
  }

  if (currentPermission !== 'granted') {
    return {
      success: false,
      permission: currentPermission,
      message:
        currentPermission === 'denied'
          ? 'Notification permission is blocked. Please enable notifications in your browser settings.'
          : 'Notification permission was not granted.'
    };
  }

  const { triggeredVia } = await dispatchSystemNotification({ title, body, url, tag });

  if (syncWithApp) {
    try {
      await apiClient('/notifications', {
        method: 'POST',
        body: {
          type: 'reminder',
          message: `${title}: ${body}`
        }
      });
    } catch (apiErr) {
      console.warn('[PWA Notification] Failed to sync with in-app history:', apiErr);
    }
  }

  return {
    success: true,
    permission: 'granted',
    triggeredVia,
    message: 'Test notification triggered successfully!'
  };
};
