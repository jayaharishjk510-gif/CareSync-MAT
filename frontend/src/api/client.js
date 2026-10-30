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
  getCaregiverInvitations,
  respondToInvitation,
  getLinkedPatients,
  getLinkedCaregivers,
  updateConsentAndPermissions,
  unlinkCaregiver,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  seedFirestoreDemoData
} from '../services/firestoreService';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

// Automatically seed demo data on first load if needed
if (typeof window !== 'undefined') {
  seedFirestoreDemoData().catch((err) => {
    console.warn('[Firestore Seeder Note]:', err.message);
  });
}

const getCurrentUser = () => {
  try {
    const raw = localStorage.getItem('caresync_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Universal Client: Maps all CareSync operations directly to Firebase Cloud Firestore.
 * This makes CareSync a serverless, live application with zero local MongoDB or Node server dependency.
 */
export const apiClient = async (endpoint, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const rawBody = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};
  const [pathname, queryString] = endpoint.split('?');
  const params = new URLSearchParams(queryString || '');
  const currentUser = getCurrentUser();

  console.log(`[Firestore API] ${method} ${pathname}`, { params: Object.fromEntries(params), body: rawBody });

  try {
    // ------------------------------------------
    // 1. AUTHENTICATION & PROFILE
    // ------------------------------------------
    if (pathname === '/auth/register' && method === 'POST') {
      const user = await registerUser(rawBody);
      localStorage.setItem('caresync_user', JSON.stringify(user));
      localStorage.setItem('caresync_token', `fb_${user._id}`);
      return {
        success: true,
        message: 'Account created successfully',
        data: { user, token: `fb_${user._id}`, ...user }
      };
    }

    if (pathname === '/auth/login' && method === 'POST') {
      const user = await loginUser(rawBody.email, rawBody.password);
      localStorage.setItem('caresync_user', JSON.stringify(user));
      localStorage.setItem('caresync_token', `fb_${user._id}`);
      return {
        success: true,
        message: 'Login successful',
        data: { user, token: `fb_${user._id}`, ...user }
      };
    }

    if (pathname === '/auth/me' && method === 'GET') {
      if (!currentUser) return { success: false, data: null };
      const user = await getUserProfile(currentUser._id || currentUser.uid);
      const activeUser = user || currentUser;
      return {
        success: true,
        data: { user: activeUser, ...activeUser }
      };
    }

    if (pathname === '/auth/profile' && method === 'PUT') {
      if (!currentUser) throw new Error('Unauthenticated');
      const uid = currentUser._id || currentUser.uid;
      const ref = doc(db, 'users', uid);
      await updateDoc(ref, { ...rawBody, updatedAt: new Date().toISOString() });
      const updated = { ...currentUser, ...rawBody };
      localStorage.setItem('caresync_user', JSON.stringify(updated));
      return { success: true, message: 'Profile updated successfully', data: updated };
    }

    // ------------------------------------------
    // 2. MEDICATIONS
    // ------------------------------------------
    if (pathname === '/medications' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const activeOnly = params.get('activeOnly') === 'true';
      const meds = await getMedications(targetPatientId, activeOnly);
      return { success: true, count: meds.length, data: meds };
    }

    if (pathname === '/medications' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const med = await createMedication(currentUser._id || currentUser.uid, rawBody);
      return { success: true, message: 'Medication and schedule saved', data: med };
    }

    if (pathname.startsWith('/medications/') && !pathname.includes('/schedules')) {
      const medId = pathname.split('/')[2];
      if (method === 'GET') {
        const med = await getMedicationById(medId);
        return { success: true, data: med };
      }
      if (method === 'PUT') {
        const med = await updateMedication(medId, rawBody);
        return { success: true, message: 'Medication updated', data: med };
      }
      if (method === 'DELETE') {
        await deleteMedication(medId);
        return { success: true, message: 'Medication deactivated' };
      }
    }

    // ------------------------------------------
    // 3. SCHEDULES
    // ------------------------------------------
    if (pathname === '/schedules' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const schedules = await getSchedules(targetPatientId);
      return { success: true, count: schedules.length, data: schedules };
    }

    if (pathname === '/schedules' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const sched = await createSchedule(currentUser._id || currentUser.uid, rawBody);
      return { success: true, message: 'Schedule created', data: sched };
    }

    if (pathname.startsWith('/schedules/') && method === 'DELETE') {
      const schedId = pathname.split('/')[2];
      await updateDoc(doc(db, 'schedules', schedId), { isActive: false });
      return { success: true, message: 'Schedule deactivated' };
    }

    // ------------------------------------------
    // 4. DOSES & ADHERENCE
    // ------------------------------------------
    if (pathname === '/doses/today' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getTodayDoses(targetPatientId);
      return { success: true, data: res };
    }

    if (pathname === '/doses/generate' && method === 'POST') {
      const targetPatientId = currentUser?._id || currentUser?.uid;
      const res = await generateDosesForPatient(targetPatientId);
      return { success: true, message: 'Doses generated successfully', data: res };
    }

    if (pathname.startsWith('/doses/') && pathname.endsWith('/take') && method === 'POST') {
      const doseId = pathname.split('/')[2];
      const res = await takeDose(doseId);
      return { success: true, message: 'Dose recorded as taken! Inventory updated.', data: res };
    }

    if (pathname === '/doses/history' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getDoseHistory(targetPatientId, 14);
      return { success: true, data: res };
    }

    if (pathname === '/adherence/stats' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const days = parseInt(params.get('days') || '7', 10);
      const res = await getAdherenceStats(targetPatientId, days);
      return { success: true, data: res };
    }

    // ------------------------------------------
    // 5. STOCK & REFILLS
    // ------------------------------------------
    if (pathname === '/stock/overview' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getStockOverview(targetPatientId);
      return { success: true, data: res };
    }

    if (pathname === '/stock/refill' && method === 'POST') {
      const patientId = currentUser?._id || currentUser?.uid;
      const res = await addRefill(patientId, rawBody.medicationId, rawBody.quantityAdded, rawBody.notes, patientId);
      return { success: true, message: 'Stock refill recorded', data: res };
    }

    if (pathname === '/stock/refills' && method === 'GET') {
      const targetPatientId = params.get('patientId') || (currentUser?.role === 'patient' ? (currentUser._id || currentUser.uid) : null);
      const res = await getRefillHistory(targetPatientId);
      return { success: true, data: res };
    }

    // ------------------------------------------
    // 6. CAREGIVERS & CONSENT
    // ------------------------------------------
    if (pathname === '/caregivers/invite' && method === 'POST') {
      if (!currentUser) throw new Error('Unauthenticated');
      const res = await inviteCaregiver(currentUser, rawBody.email);
      return { success: true, message: `Invitation sent to ${rawBody.email}`, data: res };
    }

    if (pathname === '/caregivers/invitations' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getCaregiverInvitations(currentUser.email, currentUser._id || currentUser.uid);
      return { success: true, data: res };
    }

    if (pathname.startsWith('/caregivers/invitations/') && pathname.endsWith('/respond') && method === 'POST') {
      const relId = pathname.split('/')[3];
      const res = await respondToInvitation(relId, rawBody.action, currentUser);
      return { success: true, message: `Invitation ${rawBody.action}ed successfully`, data: res };
    }

    if (pathname === '/caregivers/linked' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getLinkedCaregivers(currentUser._id || currentUser.uid);
      return { success: true, data: res };
    }

    if (pathname === '/caregivers/patients' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getLinkedPatients(currentUser._id || currentUser.uid);
      return { success: true, data: res };
    }

    if (pathname.startsWith('/caregivers/linked/') && pathname.endsWith('/consent') && method === 'PUT') {
      const relId = pathname.split('/')[3];
      await updateConsentAndPermissions(relId, rawBody.patientConsentGranted, rawBody.permissions);
      return { success: true, message: 'Consent and permissions updated' };
    }

    if (pathname.startsWith('/caregivers/linked/') && method === 'DELETE') {
      const relId = pathname.split('/')[3];
      await unlinkCaregiver(relId);
      return { success: true, message: 'Caregiver unlinked' };
    }

    // ------------------------------------------
    // 7. NOTIFICATIONS
    // ------------------------------------------
    if (pathname === '/notifications' && method === 'GET') {
      if (!currentUser) return { success: true, data: [] };
      const res = await getNotifications(currentUser._id || currentUser.uid);
      return { success: true, data: res };
    }

    if (pathname.startsWith('/notifications/') && pathname.endsWith('/read') && method === 'PUT') {
      const notifId = pathname.split('/')[2];
      await markNotificationRead(notifId);
      return { success: true, message: 'Marked read' };
    }

    if (pathname === '/notifications/read-all' && method === 'PUT') {
      if (!currentUser) return { success: true };
      await markAllNotificationsRead(currentUser._id || currentUser.uid);
      return { success: true, message: 'All marked read' };
    }

    // Default fallback
    console.warn(`[Firestore API] Unhandled route: ${method} ${pathname}`);
    return { success: true, data: {} };
  } catch (error) {
    console.error(`[Firestore API Error] ${method} ${endpoint}:`, error.message);
    throw error;
  }
};
