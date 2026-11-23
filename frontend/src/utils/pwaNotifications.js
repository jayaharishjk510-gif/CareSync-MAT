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

  // 1. Check or request permission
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

  // 2. Prepare standardized PWA notification payload
  const notificationOptions = {
    body,
    icon: '/logo-emblem.png',
    badge: '/favicon.png',
    tag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url,
      timestamp: Date.now()
    },
    actions: [
      { action: 'taken', title: 'Mark Taken' },
      { action: 'snooze', title: 'Snooze 10m' }
    ]
  };

  let triggeredVia = 'window';

  // 3. Dispatch through Service Worker registration (native PWA mobile & lock screen)
  try {
    let swShown = false;
    if ('serviceWorker' in navigator) {
      // Race navigator.serviceWorker.ready with a short timeout to prevent hanging if SW is inactive or blocked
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
      new Notification(title, notificationOptions);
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
    }
  }

  // 4. Optionally record in the in-app notification center for persistent history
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
      // In-app sync is best-effort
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
