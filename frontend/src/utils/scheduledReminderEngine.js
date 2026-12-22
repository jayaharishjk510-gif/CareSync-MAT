import { apiClient, clearApiCache } from '../api/client';
import { dispatchSystemNotification, playReminderChime } from './pwaNotifications';

const FIRED_STORAGE_PREFIX = 'caresync_fired_dose_';
const SNOOZE_STORAGE_PREFIX = 'caresync_snooze_dose_';
const MAX_SETTIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours

const activeTimers = new Map();

export const hasDoseFiredLocally = (doseId) => {
  try {
    return Boolean(localStorage.getItem(`${FIRED_STORAGE_PREFIX}${doseId}`));
  } catch {
    return false;
  }
};

export const markDoseFiredLocally = (doseId) => {
  try {
    localStorage.setItem(`${FIRED_STORAGE_PREFIX}${doseId}`, String(Date.now()));
  } catch (_) {}
};

export const getDoseSnoozeUntil = (doseId) => {
  try {
    const val = localStorage.getItem(`${SNOOZE_STORAGE_PREFIX}${doseId}`);
    return val ? Number(val) : 0;
  } catch {
    return 0;
  }
};

export const clearDoseSnooze = (doseId) => {
  try {
    localStorage.removeItem(`${SNOOZE_STORAGE_PREFIX}${doseId}`);
  } catch (_) {}
};

export const snoozeDoseReminder = (doseId, minutes = 10) => {
  const until = Date.now() + minutes * 60 * 1000;
  try {
    localStorage.setItem(`${SNOOZE_STORAGE_PREFIX}${doseId}`, String(until));
  } catch (_) {}
  return until;
};

export const formatDoseNotificationPayload = (dose) => {
  const med = dose.medicationId || {};
  const dosageStr = med.dosageAmount ? ` ${med.dosageAmount}${med.dosageUnit || 'mg'}` : '';
  const qtyPerDose = med.stock?.quantityPerDose || 1;
  const form = med.form || 'tablet';
  const foodTag =
    med.foodTiming === 'before_food'
      ? ' • Before Food'
      : med.foodTiming === 'after_food'
      ? ' • After Food'
      : '';
  const timeStr = new Date(dose.scheduledTime).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  });

  return {
    title: `CareSync • Dose Due (${timeStr})`,
    body: `Time to take ${med.name || 'Medication'}${dosageStr} (${qtyPerDose} ${form}${foodTag})`,
    url: '/today',
    tag: `dose_${dose._id || dose.id}`,
    doseId: dose._id || dose.id,
    scheduledTime: dose.scheduledTime
  };
};

/**
 * Triggers system notification, in-app toast, audio chime, and Firestore notificationLog entry
 * (deduplicated per dose unless triggered as an expired snooze).
 */
export const triggerScheduledDoseAlert = async (dose, { showToast, onTriggered, isSnoozeWake = false } = {}) => {
  const doseId = dose._id || dose.id;
  if (!doseId || dose.status === 'taken') return false;

  // Check if snoozed and snooze period hasn't expired yet
  const snoozeUntil = getDoseSnoozeUntil(doseId);
  if (snoozeUntil && Date.now() < snoozeUntil) {
    return false;
  }
  if (snoozeUntil && Date.now() >= snoozeUntil) {
    clearDoseSnooze(doseId);
    isSnoozeWake = true;
  }

  if (!isSnoozeWake && hasDoseFiredLocally(doseId)) {
    return false;
  }

  const payload = formatDoseNotificationPayload(dose);
  if (isSnoozeWake) {
    payload.title = `CareSync • Snoozed Reminder`;
    payload.tag = `dose_snooze_${doseId}_${Date.now()}`;
  }

  // Mark locally immediately to prevent parallel timers/tabs from double-firing
  markDoseFiredLocally(doseId);

  // Record in Firestore notificationLogs with deterministic customId (unless snooze wake)
  let alreadySentRemotely = false;
  if (!isSnoozeWake) {
    try {
      const notifRes = await apiClient('/notifications', {
        method: 'POST',
        body: {
          type: 'reminder',
          customId: `notif_due_${doseId}`,
          message: `${payload.title}: ${payload.body}`
        }
      });
      if (notifRes?.data?.alreadySent) {
        alreadySentRemotely = true;
      }
    } catch (_) {}
  }

  if (!alreadySentRemotely || isSnoozeWake) {
    await dispatchSystemNotification(payload);
    playReminderChime();
    if (typeof showToast === 'function') {
      showToast(payload.body, 'info');
    }
    if (typeof onTriggered === 'function') {
      onTriggered();
    }
    return true;
  }

  return false;
};

export const clearAllScheduledTimers = () => {
  for (const timerId of activeTimers.values()) {
    clearTimeout(timerId);
  }
  activeTimers.clear();
};

/**
 * Arms exact setTimeout timers for all upcoming doses (and snoozed reminders) today,
 * and posts schedule metadata to active Service Worker if present.
 */
export const armUpcomingDoseTimers = (doses = [], { showToast, onTriggered } = {}) => {
  clearAllScheduledTimers();
  const nowMs = Date.now();
  let nextUpcomingDose = null;

  for (const dose of doses) {
    if (dose.status === 'taken') continue;
    const doseId = dose._id || dose.id;
    const snoozeUntil = getDoseSnoozeUntil(doseId);
    const dueMs = new Date(dose.scheduledTime).getTime();

    const triggerAtMs = snoozeUntil > nowMs ? snoozeUntil : dueMs;
    const delayMs = triggerAtMs - nowMs;

    if (delayMs > 0 && delayMs <= MAX_SETTIMEOUT_MS) {
      if (!nextUpcomingDose || triggerAtMs < nextUpcomingDose.triggerAtMs) {
        nextUpcomingDose = { ...dose, triggerAtMs };
      }

      const timerId = setTimeout(() => {
        activeTimers.delete(doseId);
        // Clear stale cache and immediately run trigger
        clearApiCache('GET_/doses');
        triggerScheduledDoseAlert(dose, {
          showToast,
          onTriggered,
          isSnoozeWake: snoozeUntil > 0
        });
      }, delayMs + 250); // +250ms ensures clock has crossed exact boundary

      activeTimers.set(doseId, timerId);
    }
  }

  // Also sync upcoming payload to Service Worker for background/click awareness
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
    try {
      const compactSchedules = doses
        .filter((d) => d.status !== 'taken')
        .map((d) => formatDoseNotificationPayload(d));
      navigator.serviceWorker.controller.postMessage({
        type: 'SYNC_SCHEDULES',
        payload: { doses: compactSchedules }
      });
    } catch (_) {}
  }

  return nextUpcomingDose;
};

/**
 * Prunes fired/snoozed keys older than 48 hours to keep localStorage tidy.
 */
export const pruneOldReminderKeys = () => {
  try {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const keys = Object.keys(localStorage);
    for (const k of keys) {
      if (k.startsWith(FIRED_STORAGE_PREFIX) || k.startsWith(SNOOZE_STORAGE_PREFIX)) {
        const val = Number(localStorage.getItem(k) || 0);
        if (val && val < cutoff) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch (_) {}
};
