import {
  registerUser,
  loginUser,
  getUserProfile,
  getMedications,
  getMedicationById,
  createMedication,
  updateMedication,
  deleteMedication,
  getSchedules,
  createSchedule,
  generateDosesForPatient,
  getTodayDoses,
  takeDose,
  getDoseHistory,
  getAdherenceStats,
  getStockOverview,
  addRefill,
  getRefillHistory,
  inviteCaregiver,
  generateQrInvite,
  scanAndLinkCaregiver,
  getCaregiverInvitations,
  respondToInvitation,
  getLinkedPatients,
  getLinkedCaregivers,
  updateConsentAndPermissions,
  unlinkCaregiver,
  getNotifications,
  sendNotification,
  markNotificationRead,
  markAllNotificationsRead,
  syncScheduledDoseReminders,
  submitDataDeletionRequest
} from '../services/firestoreService';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

const getCurrentUser = () => {
  try {
    const raw = localStorage.getItem('caresync_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// ==========================================
// HIGH-SPEED CLIENT CACHE & SWR (Instant Tab Navigation)
// ==========================================
const apiCache = new Map();
const inFlightRequests = new Map();
const CACHE_FRESH_MS = 45000; // 45 seconds strictly fresh
const SWR_WINDOW_MS = 10 * 60 * 1000; // 10 minutes Stale-While-Revalidate window

const getCachedData = (key) => {
  const inMem = apiCache.get(key);
  if (inMem) return inMem;
  try {
    const stored = sessionStorage.getItem(`cs_cache_${key}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      apiCache.set(key, parsed);
      return parsed;
    }
  } catch (_) {}
  return null;
};

const setCachedData = (key, data) => {
  const entry = { timestamp: Date.now(), data };
  apiCache.set(key, entry);
  try {
    sessionStorage.setItem(`cs_cache_${key}`, JSON.stringify(entry));
  } catch (_) {}
};

export const clearApiCache = (filterPrefix = '') => {
  if (!filterPrefix) {
    apiCache.clear();
    try {
      const keys = Object.keys(sessionStorage);
      for (const k of keys) {
        if (k.startsWith('cs_cache_')) sessionStorage.removeItem(k);
      }
    } catch (_) {}
  } else {
    for (const key of apiCache.keys()) {
      if (key.includes(filterPrefix)) {
        apiCache.delete(key);
        try {
          sessionStorage.removeItem(`cs_cache_${key}`);
        } catch (_) {}
      }
    }
  }
};

const executeApiCall = async (pathname, queryString, params, method, rawBody, currentUser) => {
  try {
    let result = null;

    // ------------------------------------------
    // 1. AUTHENTICATION & PROFILE
    // ------------------------------------------
    if (pathname === '/auth/register' && method === 'POST') {
      const user = await registerUser(rawBody);
      localStorage.setItem('caresync_user', JSON.stringify(user));
      localStorage.setItem('caresync_token', `fb_${user._id}`);
      result = {
        success: true,
        message: 'Account created successfully',
        data: { user, token: `fb_${user._id}`, ...user }
      };
    } else if (pathname === '/auth/login' && method === 'POST') {
      const user = await loginUser(rawBody.email, rawBody.password);
      localStorage.setItem('caresync_user', JSON.stringify(user));
      localStorage.setItem('caresync_token', `fb_${user._id}`);
      result = {
        success: true,
        message: 'Login successful',
        data: { user, token: `fb_${user._id}`, ...user }
      };
    } else if (pathname === '/auth/me' && method === 'GET') {
      if (!currentUser) return { success: false, data: null };
      const user = await getUserProfile(currentUser._id || currentUser.uid);
      const activeUser = user || currentUser;
      result = {
        success: true,
        data: { user: activeUser, ...activeUser }
      };
    } else if (pathname === '/auth/profile' && method === 'PUT') {
      if (!currentUser) throw new Error('Unauthenticated');
      const uid = currentUser._id || currentUser.uid;
      const ref = doc(db, 'users', uid);
      await updateDoc(ref, { ...rawBody, updatedAt: new Date().toISOString() });
      const updated = { ...currentUser, ...rawBody };
      localStorage.setItem('caresync_user', JSON.stringify(updated));
      clearApiCache();
      result = { success: true, message: 'Profile updated successfully', data: updated };
    }

    // ------------------------------------------
    // 2. MEDICATIONS
    // ------------------------------------------
    else if (pathname === '/medications' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const activeOnly = params.get('activeOnly') === 'true';
      const meds = await getMedications(targetPatientId, activeOnly);
      result = { success: true, count: meds.length, data: meds };
    } else if (pathname === '/medications' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const med = await createMedication(currentUser._id || currentUser.uid, rawBody);
      clearApiCache();
      result = { success: true, message: 'Medication and schedule saved', data: med };
    } else if (pathname.startsWith('/medications/') && !pathname.includes('/schedules')) {
      const medId = pathname.split('/')[2];
      if (method === 'GET') {
        const med = await getMedicationById(medId);
        result = { success: true, data: med };
      } else if (method === 'PUT') {
        const med = await updateMedication(medId, rawBody);
        clearApiCache();
        result = { success: true, message: 'Medication updated', data: med };
      } else if (method === 'DELETE') {
        await deleteMedication(medId);
        clearApiCache();
        result = { success: true, message: 'Medication deactivated' };
      }
    }

    // ------------------------------------------
    // 3. SCHEDULES
    // ------------------------------------------
    else if (pathname === '/schedules' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const schedules = await getSchedules(targetPatientId);
      result = { success: true, count: schedules.length, data: schedules };
    } else if (pathname === '/schedules' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const sched = await createSchedule(currentUser._id || currentUser.uid, rawBody);
      clearApiCache();
      result = { success: true, message: 'Schedule created', data: sched };
    } else if (pathname.startsWith('/schedules/') && method === 'DELETE') {
      const schedId = pathname.split('/')[2];
      await updateDoc(doc(db, 'schedules', schedId), { isActive: false });
      clearApiCache();
      result = { success: true, message: 'Schedule deactivated' };
    }

    // ------------------------------------------
    // 4. DOSES & ADHERENCE
    // ------------------------------------------
    else if (pathname === '/doses/today' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getTodayDoses(targetPatientId);
      result = { success: true, data: res };
    } else if (pathname === '/doses/generate' && method === 'POST') {
      const targetPatientId = currentUser?._id || currentUser?.uid;
      const res = await generateDosesForPatient(targetPatientId, true);
      clearApiCache('GET_/doses');
      result = { success: true, message: 'Doses generated successfully', data: res };
    } else if (pathname.startsWith('/doses/') && pathname.endsWith('/take') && method === 'POST') {
      const doseId = pathname.split('/')[2];
      const res = await takeDose(doseId);
      clearApiCache();
      result = { success: true, message: 'Dose recorded as taken! Inventory updated.', data: res };
    } else if (pathname === '/doses/history' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getDoseHistory(targetPatientId, 14);
      result = { success: true, data: res };
    } else if (pathname === '/adherence/stats' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const days = parseInt(params.get('days') || '7', 10);
      const res = await getAdherenceStats(targetPatientId, days);
      result = { success: true, data: res };
    }

    // ------------------------------------------
    // 5. STOCK & REFILLS
    // ------------------------------------------
    else if (pathname === '/stock/overview' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getStockOverview(targetPatientId);
      result = { success: true, data: res };
    } else if (pathname === '/stock/refill' && method === 'POST') {
      const patientId = rawBody.patientId || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : rawBody.patientId) || (currentUser?._id || currentUser?.uid);
      const recordedBy = currentUser?._id || currentUser?.uid;
      const res = await addRefill(patientId, rawBody.medicationId, rawBody.quantityAdded, rawBody.notes, recordedBy);
      clearApiCache();
      result = { success: true, message: 'Stock refill recorded', data: res };
    } else if (pathname === '/stock/refills' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getRefillHistory(targetPatientId);
      result = { success: true, data: res };
    }

    // ------------------------------------------
    // 6. CAREGIVERS & CONSENT & QR CODE LINKING
    // ------------------------------------------
    else if (pathname === '/caregivers/invite' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const res = await inviteCaregiver(currentUser, rawBody.email);
      clearApiCache('GET_/caregivers');
      result = { success: true, message: `Invitation sent to ${rawBody.email}`, data: res };
    } else if (pathname === '/caregivers/qr-invite' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const res = await generateQrInvite(currentUser, rawBody.expiresInMinutes || 15);
      result = { success: true, data: res };
    } else if (pathname === '/caregivers/qr-link' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const res = await scanAndLinkCaregiver(currentUser, rawBody.qrPayload);
      clearApiCache('GET_/caregivers');
      result = { success: true, message: 'Successfully connected with patient via QR code!', data: res };
    } else if (pathname === '/caregivers/invitations' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getCaregiverInvitations(currentUser.email, currentUser._id || currentUser.uid);
      result = { success: true, data: res };
    } else if (pathname.startsWith('/caregivers/invitations/') && pathname.endsWith('/respond') && method === 'POST') {
      const relId = pathname.split('/')[3];
      const res = await respondToInvitation(relId, rawBody.action, currentUser);
      clearApiCache('GET_/caregivers');
      result = { success: true, message: `Invitation ${rawBody.action}ed successfully`, data: res };
    } else if (pathname === '/caregivers/linked' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getLinkedCaregivers(currentUser._id || currentUser.uid);
      result = { success: true, data: res };
    } else if (pathname === '/caregivers/patients' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getLinkedPatients(currentUser._id || currentUser.uid);
      result = { success: true, data: res };
    } else if (pathname.startsWith('/caregivers/linked/') && pathname.endsWith('/consent') && method === 'PUT') {
      const relId = pathname.split('/')[3];
      await updateConsentAndPermissions(relId, rawBody.patientConsentGranted, rawBody.permissions);
      clearApiCache('GET_/caregivers');
      result = { success: true, message: 'Consent and permissions updated' };
    } else if (pathname.startsWith('/caregivers/linked/') && method === 'DELETE') {
      const relId = pathname.split('/')[3];
      await unlinkCaregiver(relId);
      clearApiCache('GET_/caregivers');
      result = { success: true, message: 'Caregiver unlinked' };
    }

    // ------------------------------------------
    // 7. NOTIFICATIONS & REMINDER SYNC
    // ------------------------------------------
    else if (pathname === '/notifications/sync-reminders' && method === 'POST') {
      if (!currentUser) return { success: true, data: { dueReminders: [], upcomingDoses: [], missedEscalated: 0 } };
      const syncRes = await syncScheduledDoseReminders(
        currentUser._id || currentUser.uid,
        currentUser.name || 'Patient'
      );
      if (syncRes.missedEscalated > 0) {
        clearApiCache('GET_/doses');
        clearApiCache('GET_/notifications');
      }
      result = { success: true, data: syncRes };
    } else if (pathname === '/notifications' && method === 'GET') {
      if (!currentUser) return { success: true, data: { notifications: [], unreadCount: 0, pagination: { page: 1, pages: 1, total: 0 } } };
      const allList = await getNotifications(currentUser._id || currentUser.uid);
      const unreadCount = allList.filter((n) => !n.isRead).length;
      const unreadOnly = params.get('unreadOnly') === 'true';
      const filtered = unreadOnly ? allList.filter((n) => !n.isRead) : allList;
      const page = Math.max(1, parseInt(params.get('page') || '1', 10));
      const limit = Math.max(1, parseInt(params.get('limit') || '50', 10));
      const start = (page - 1) * limit;
      const paginatedList = filtered.slice(start, start + limit);
      const totalPages = Math.max(1, Math.ceil(filtered.length / limit));

      result = {
        success: true,
        data: {
          notifications: paginatedList,
          unreadCount,
          pagination: {
            page,
            limit,
            total: filtered.length,
            pages: totalPages
          }
        }
      };
    } else if (pathname === '/notifications' && method === 'POST') {
      if (!currentUser) return { success: false, message: 'Unauthenticated' };
      const newNotif = await sendNotification({
        recipientId: rawBody.recipientId || currentUser._id || currentUser.uid,
        patientId: rawBody.patientId || currentUser._id || currentUser.uid,
        type: rawBody.type || 'reminder',
        channel: rawBody.channel || 'in_app',
        customId: rawBody.customId || null,
        message: rawBody.message || 'PWA Test Reminder: Time to take Paracetamol 500mg'
      });
      clearApiCache('GET_/notifications');
      result = { success: true, data: newNotif };
    } else if (pathname.startsWith('/notifications/') && pathname.endsWith('/read') && (method === 'PUT' || method === 'PATCH')) {
      const notifId = pathname.split('/')[2];
      await markNotificationRead(notifId);
      clearApiCache('GET_/notifications');
      result = { success: true, message: 'Marked read' };
    } else if ((pathname === '/notifications/read-all' || pathname === '/notifications/mark-all-read') && (method === 'PUT' || method === 'POST')) {
      if (!currentUser) return { success: true };
      await markAllNotificationsRead(currentUser._id || currentUser.uid);
      clearApiCache('GET_/notifications');
      result = { success: true, message: 'All marked read' };
    }

    // ------------------------------------------
    // 8. LEGAL & DATA DELETION
    // ------------------------------------------
    else if (pathname === '/data-deletion' && method === 'POST') {
      const res = await submitDataDeletionRequest({
        email: rawBody.email,
        reason: rawBody.reason,
        userId: currentUser?._id || currentUser?.uid
      });
      result = {
        success: true,
        message: 'Your data deletion request has been submitted successfully.',
        data: res
      };
    }

    // Default fallback
    if (!result) {
      console.warn(`[Firestore API] Unhandled route: ${method} ${pathname}`);
      result = { success: true, data: {} };
    }

    return result;
  } catch (error) {
    console.error(`[Firestore API Error] ${method} ${pathname}:`, error.message);
    throw error;
  }
};

export const apiClient = async (endpoint, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const rawBody = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};
  const [pathname, queryString] = endpoint.split('?');
  const params = new URLSearchParams(queryString || '');
  const currentUser = getCurrentUser();

  // Invalidate cache on mutations
  if (method !== 'GET') {
    if (pathname.includes('/doses/') || pathname.includes('/stock/') || pathname.includes('/medications')) {
      clearApiCache('GET_/doses');
      clearApiCache('GET_/stock');
      clearApiCache('GET_/medications');
      clearApiCache('GET_/adherence');
      clearApiCache('GET_/schedules');
    }
    if (pathname.includes('/caregivers')) {
      clearApiCache('GET_/caregivers');
    }
    if (pathname.includes('/notifications')) {
      clearApiCache('GET_/notifications');
    }
    if (pathname.includes('/auth/profile')) {
      clearApiCache('GET_/auth/profile');
    }
  }

  // Cache lookup & deduplication for GET requests
  const userKey = currentUser?._id || currentUser?.uid || 'anon';
  const cacheKey = `${method}_${endpoint}_${userKey}`;

  if (method === 'GET') {
    const cached = getCachedData(cacheKey);
    const now = Date.now();

    // 1. Strictly fresh cache: return in 0ms without network call
    if (cached && (now - cached.timestamp < CACHE_FRESH_MS)) {
      return cached.data;
    }

    // 2. In-flight request deduplication: if exact query is already loading, reuse it
    if (inFlightRequests.has(cacheKey)) {
      if (cached && (now - cached.timestamp < SWR_WINDOW_MS)) {
        return cached.data;
      }
      return inFlightRequests.get(cacheKey);
    }

    // 3. Stale-While-Revalidate: return stale data instantly, refresh in background
    if (cached && (now - cached.timestamp < SWR_WINDOW_MS)) {
      const bgPromise = executeApiCall(pathname, queryString, params, method, rawBody, currentUser)
        .then((fresh) => {
          setCachedData(cacheKey, fresh);
          return fresh;
        })
        .catch((err) => {
          console.warn('[SWR Background Refresh Error]', err);
        })
        .finally(() => {
          inFlightRequests.delete(cacheKey);
        });

      inFlightRequests.set(cacheKey, bgPromise);
      return cached.data;
    }

    // 4. Cold fetch
    const requestPromise = executeApiCall(pathname, queryString, params, method, rawBody, currentUser)
      .then((data) => {
        setCachedData(cacheKey, data);
        return data;
      })
      .finally(() => {
        inFlightRequests.delete(cacheKey);
      });

    inFlightRequests.set(cacheKey, requestPromise);
    return requestPromise;
  }

  // Non-GET requests (mutations) execute directly
  const mutRes = await executeApiCall(pathname, queryString, params, method, rawBody, currentUser);

  if (
    typeof window !== 'undefined' &&
    (pathname.includes('/medications') || pathname.includes('/schedules') || pathname.includes('/doses/'))
  ) {
    window.dispatchEvent(new CustomEvent('caresync:schedule-changed'));
  }

  return mutRes;
};
