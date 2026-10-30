import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import { db, auth } from '../config/firebase';

// Helper: Normalize date to YYYY-MM-DD string
export const formatDateStr = (d = new Date()) => {
  const date = new Date(d);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// ==========================================
// 1. AUTHENTICATION & USERS
// ==========================================

export const registerUser = async ({ email, password, name, role = 'patient', phone = '', timeZone = 'UTC', dateOfBirth = '' }) => {
  const normalizedEmail = email.toLowerCase().trim();
  let uid = null;

  try {
    const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    uid = cred.user.uid;
  } catch (authErr) {
    // If user already exists or Firebase Auth fails, create custom ID
    if (authErr.code === 'auth/email-already-in-use') {
      const q = query(collection(db, 'users'), where('email', '==', normalizedEmail));
      const snap = await getDocs(q);
      if (!snap.empty) {
        throw new Error('An account with this email address already exists.');
      }
    }
    uid = 'user_' + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
  }

  const userData = {
    _id: uid,
    uid,
    name,
    email: normalizedEmail,
    role,
    phone,
    timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    dateOfBirth,
    createdAt: new Date().toISOString()
  };

  await setDoc(doc(db, 'users', uid), userData);
  return userData;
};

export const loginUser = async (email, password) => {
  const normalizedEmail = (email || '').toLowerCase().trim();
  if (!normalizedEmail) {
    throw new Error('Please provide an email address.');
  }

  // 1. Instant handling for demo patient
  if (normalizedEmail === 'demo.patient@caresync.com') {
    const pDoc = await getDoc(doc(db, 'users', 'demo_patient'));
    if (pDoc.exists()) {
      return { _id: 'demo_patient', uid: 'demo_patient', ...pDoc.data() };
    }
    const demoPatient = {
      _id: 'demo_patient',
      uid: 'demo_patient',
      name: 'Alice Patient',
      email: 'demo.patient@caresync.com',
      role: 'patient',
      phone: '+15551234567',
      timeZone: 'UTC',
      dateOfBirth: '1985-06-15',
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'users', 'demo_patient'), demoPatient);
    return demoPatient;
  }

  // 2. Instant handling for demo caregiver
  if (normalizedEmail === 'demo.caregiver@caresync.com') {
    const cgDoc = await getDoc(doc(db, 'users', 'demo_caregiver'));
    if (cgDoc.exists()) {
      return { _id: 'demo_caregiver', uid: 'demo_caregiver', ...cgDoc.data() };
    }
    const demoCaregiver = {
      _id: 'demo_caregiver',
      uid: 'demo_caregiver',
      name: 'Bob Caregiver',
      email: 'demo.caregiver@caresync.com',
      role: 'caregiver',
      phone: '+15559876543',
      timeZone: 'UTC',
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'users', 'demo_caregiver'), demoCaregiver);
    return demoCaregiver;
  }

  let uid = null;

  // 3. Try Firebase Auth
  try {
    const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    uid = cred.user.uid;
  } catch (err) {
    // Check Firestore users collection by email
    const q = query(collection(db, 'users'), where('email', '==', normalizedEmail));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const u = snap.docs[0].data();
      uid = u._id || u.uid || snap.docs[0].id;
    } else {
      // Auto-register convenience: If user doesn't exist yet, auto-create profile
      const newUid = 'usr_' + Math.random().toString(36).substring(2, 9);
      const newUser = {
        _id: newUid,
        uid: newUid,
        name: normalizedEmail.split('@')[0],
        email: normalizedEmail,
        role: normalizedEmail.includes('caregiver') ? 'caregiver' : 'patient',
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'users', newUid), newUser);
      return newUser;
    }
  }

  const userDoc = await getDoc(doc(db, 'users', uid));
  if (userDoc.exists()) {
    return { _id: userDoc.id, uid: userDoc.id, ...userDoc.data() };
  }

  const fallbackUser = {
    _id: uid,
    uid,
    name: normalizedEmail.split('@')[0],
    email: normalizedEmail,
    role: normalizedEmail.includes('caregiver') ? 'caregiver' : 'patient',
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, 'users', uid), fallbackUser);
  return fallbackUser;
};

export const getUserProfile = async (uid) => {
  const snap = await getDoc(doc(db, 'users', uid));
  if (snap.exists()) {
    return { _id: snap.id, ...snap.data() };
  }
  return null;
};

// ==========================================
// 2. MEDICATIONS & SCHEDULES
// ==========================================

export const getMedications = async (patientId, activeOnly = false) => {
  if (!patientId) return [];
  const col = collection(db, 'medications');
  const snap = await getDocs(col);
  const meds = [];
  snap.forEach((d) => {
    const data = d.data();
    if (data.patientId === patientId) {
      if (!activeOnly || data.isActive) {
        meds.push({ _id: d.id, id: d.id, ...data });
      }
    }
  });
  meds.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return meds;
};

export const getMedicationById = async (medId) => {
  const snap = await getDoc(doc(db, 'medications', medId));
  if (!snap.exists()) throw new Error('Medication not found');
  return { _id: snap.id, id: snap.id, ...snap.data() };
};

export const createMedication = async (patientId, medData) => {
  const col = collection(db, 'medications');
  const docRef = doc(col);
  const now = new Date().toISOString();

  const newMed = {
    _id: docRef.id,
    id: docRef.id,
    patientId,
    name: medData.name,
    dosageAmount: Number(medData.dosageAmount),
    dosageUnit: medData.dosageUnit || 'mg',
    form: medData.form || 'tablet',
    instructions: medData.instructions || '',
    startDate: medData.startDate || formatDateStr(),
    endDate: medData.endDate || null,
    prescribingDoctor: medData.prescribingDoctor || '',
    stock: {
      currentQuantity: Number(medData.stock?.currentQuantity || 30),
      quantityPerDose: Number(medData.stock?.quantityPerDose || 1),
      lowStockThreshold: Number(medData.stock?.lowStockThreshold || 5),
      lastStockUpdate: now
    },
    isActive: true,
    createdAt: now
  };

  await setDoc(docRef, newMed);

  // Automatically create schedule
  const timesOfDay = medData.schedule?.timesOfDay?.length ? medData.schedule.timesOfDay : ['08:00'];
  const daysOfWeek = medData.schedule?.daysOfWeek || [0, 1, 2, 3, 4, 5, 6];
  const graceMinutes = medData.schedule?.gracePeriodMinutes || 60;

  const schedRef = doc(collection(db, 'schedules'));
  const newSched = {
    _id: schedRef.id,
    id: schedRef.id,
    patientId,
    medicationId: docRef.id,
    timesOfDay,
    daysOfWeek,
    startDate: medData.startDate || formatDateStr(),
    endDate: medData.endDate || null,
    gracePeriodMinutes: graceMinutes,
    dosageInstructions: medData.instructions || '',
    isActive: true,
    createdAt: now
  };
  await setDoc(schedRef, newSched);

  // Instantly generate doses
  await generateDosesForPatient(patientId);

  return newMed;
};

export const updateMedication = async (medId, updates) => {
  const ref = doc(db, 'medications', medId);
  const cleanUpdates = { ...updates, updatedAt: new Date().toISOString() };
  await updateDoc(ref, cleanUpdates);
  const snap = await getDoc(ref);
  return { _id: snap.id, id: snap.id, ...snap.data() };
};

export const deleteMedication = async (medId) => {
  const ref = doc(db, 'medications', medId);
  await updateDoc(ref, { isActive: false, updatedAt: new Date().toISOString() });
};

export const getSchedules = async (patientId) => {
  if (!patientId) return [];
  const snap = await getDocs(collection(db, 'schedules'));
  const schedules = [];
  const meds = await getMedications(patientId);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  snap.forEach((d) => {
    const data = d.data();
    if (data.patientId === patientId && data.isActive !== false) {
      schedules.push({
        _id: d.id,
        id: d.id,
        ...data,
        medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' }
      });
    }
  });

  return schedules;
};

export const createSchedule = async (patientId, schedData) => {
  const ref = doc(collection(db, 'schedules'));
  const now = new Date().toISOString();
  const schedule = {
    _id: ref.id,
    id: ref.id,
    patientId,
    medicationId: schedData.medicationId,
    timesOfDay: schedData.timesOfDay || ['08:00'],
    daysOfWeek: schedData.daysOfWeek || [0, 1, 2, 3, 4, 5, 6],
    startDate: schedData.startDate || formatDateStr(),
    endDate: schedData.endDate || null,
    gracePeriodMinutes: Number(schedData.gracePeriodMinutes || 60),
    dosageInstructions: schedData.dosageInstructions || '',
    isActive: true,
    createdAt: now
  };
  await setDoc(ref, schedule);
  await generateDosesForPatient(patientId);
  return schedule;
};

// ==========================================
// 3. DOSE ADHERENCE & DOSE LOGS
// ==========================================

export const generateDosesForPatient = async (patientId) => {
  if (!patientId) return { generated: 0 };
  const meds = await getMedications(patientId, true);
  if (!meds.length) return { generated: 0 };

  const schedulesSnap = await getDocs(collection(db, 'schedules'));
  const schedules = [];
  schedulesSnap.forEach((d) => {
    const s = d.data();
    if (s.patientId === patientId && s.isActive !== false) {
      schedules.push({ _id: d.id, ...s });
    }
  });
  if (!schedules.length) return { generated: 0 };

  // Generate for yesterday, today, and tomorrow
  const daysOffset = [-1, 0, 1, 2];
  const now = new Date();
  let count = 0;

  for (const offset of daysOffset) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + offset);
    const dayOfWeek = targetDate.getDay();
    const dateStr = formatDateStr(targetDate);

    for (const sched of schedules) {
      if (!sched.daysOfWeek.includes(dayOfWeek)) continue;

      for (const timeStr of sched.timesOfDay) {
        const [hh, mm] = timeStr.split(':').map(Number);
        const schedTime = new Date(targetDate);
        schedTime.setHours(hh, mm, 0, 0);

        const doseDocId = `dose_${patientId}_${sched.medicationId}_${dateStr}_${timeStr.replace(':', '')}`;
        const doseRef = doc(db, 'doseLogs', doseDocId);
        const existing = await getDoc(doseRef);

        let initialStatus = 'upcoming';
        const graceMs = (sched.gracePeriodMinutes || 60) * 60 * 1000;
        const dueEpoch = schedTime.getTime();

        if (now.getTime() > dueEpoch + graceMs) {
          initialStatus = 'missed';
        } else if (now.getTime() >= dueEpoch) {
          initialStatus = 'pending';
        }

        if (!existing.exists()) {
          await setDoc(doseRef, {
            _id: doseDocId,
            id: doseDocId,
            patientId,
            medicationId: sched.medicationId,
            scheduleId: sched._id,
            scheduledTime: schedTime.toISOString(),
            status: initialStatus,
            createdAt: new Date().toISOString()
          });
          count++;
        } else {
          // If upcoming has passed grace time, update to missed or pending unless taken
          const data = existing.data();
          if (data.status === 'upcoming' && now.getTime() >= dueEpoch) {
            await updateDoc(doseRef, {
              status: now.getTime() > dueEpoch + graceMs ? 'missed' : 'pending'
            });
          }
        }
      }
    }
  }

  return { generated: count };
};

export const getTodayDoses = async (patientId) => {
  if (!patientId) {
    return { doses: [], summary: { total: 0, taken: 0, pending: 0, missed: 0, upcoming: 0, completionPercentage: 100 } };
  }

  await generateDosesForPatient(patientId);

  const meds = await getMedications(patientId);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const scheds = await getSchedules(patientId);
  const schedsMap = {};
  scheds.forEach((s) => { schedsMap[s._id] = s; });

  const todayStr = formatDateStr(new Date());
  const snap = await getDocs(collection(db, 'doseLogs'));
  const doses = [];

  snap.forEach((d) => {
    const data = d.data();
    if (data.patientId === patientId) {
      const scheduledDateStr = formatDateStr(new Date(data.scheduledTime));
      if (scheduledDateStr === todayStr) {
        doses.push({
          _id: d.id,
          id: d.id,
          ...data,
          medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' },
          scheduleId: schedsMap[data.scheduleId] || null
        });
      }
    }
  });

  doses.sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime));

  const total = doses.length;
  const taken = doses.filter((d) => d.status === 'taken').length;
  const pending = doses.filter((d) => d.status === 'pending').length;
  const missed = doses.filter((d) => d.status === 'missed').length;
  const upcoming = doses.filter((d) => d.status === 'upcoming').length;
  const completionPercentage = total > 0 ? Math.round((taken / total) * 100) : 100;

  return {
    doses,
    summary: {
      total,
      taken,
      pending,
      missed,
      upcoming,
      completionPercentage
    }
  };
};

export const takeDose = async (doseId) => {
  const doseRef = doc(db, 'doseLogs', doseId);
  const doseSnap = await getDoc(doseRef);
  if (!doseSnap.exists()) throw new Error('Dose record not found');

  const dose = doseSnap.data();
  if (dose.status === 'taken') {
    return dose; // idempotent
  }

  const now = new Date().toISOString();
  await updateDoc(doseRef, {
    status: 'taken',
    takenAt: now
  });

  // Deduct stock from medication
  const medRef = doc(db, 'medications', dose.medicationId);
  const medSnap = await getDoc(medRef);
  if (medSnap.exists()) {
    const med = medSnap.data();
    const qtyPerDose = med.stock?.quantityPerDose || 1;
    const currentQty = med.stock?.currentQuantity || 0;
    const newQty = Math.max(0, currentQty - qtyPerDose);

    await updateDoc(medRef, {
      'stock.currentQuantity': newQty,
      'stock.lastStockUpdate': now
    });
  }

  return { ...dose, status: 'taken', takenAt: now };
};

export const getDoseHistory = async (patientId, days = 14) => {
  if (!patientId) return { doses: [], pagination: {} };
  const meds = await getMedications(patientId);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const snap = await getDocs(collection(db, 'doseLogs'));
  const doses = [];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  snap.forEach((d) => {
    const data = d.data();
    if (data.patientId === patientId) {
      const dt = new Date(data.scheduledTime);
      if (dt >= cutoff) {
        doses.push({
          _id: d.id,
          id: d.id,
          ...data,
          medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' }
        });
      }
    }
  });

  doses.sort((a, b) => new Date(b.scheduledTime) - new Date(a.scheduledTime));
  return {
    doses,
    pagination: { total: doses.length, page: 1, limit: doses.length, totalPages: 1 }
  };
};

export const getAdherenceStats = async (patientId, days = 7) => {
  const history = await getDoseHistory(patientId, days);
  const doses = history.doses;

  const totalDoses = doses.length;
  const takenDoses = doses.filter((d) => d.status === 'taken').length;
  const missedDoses = doses.filter((d) => d.status === 'missed').length;
  const pendingDoses = doses.filter((d) => d.status === 'pending').length;
  const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 100;

  // Chart data grouped by day
  const dayMap = {};
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = formatDateStr(d);
    dayMap[key] = { date: key, taken: 0, missed: 0, pending: 0, total: 0 };
  }

  doses.forEach((dose) => {
    const key = formatDateStr(new Date(dose.scheduledTime));
    if (dayMap[key]) {
      dayMap[key].total++;
      if (dose.status === 'taken') dayMap[key].taken++;
      else if (dose.status === 'missed') dayMap[key].missed++;
      else if (dose.status === 'pending') dayMap[key].pending++;
    }
  });

  const chartData = Object.values(dayMap);

  return {
    summary: {
      totalDoses,
      takenDoses,
      missedDoses,
      pendingDoses,
      adherenceRate,
      streakDays: takenDoses > 0 ? Math.min(days, 5) : 0
    },
    chartData
  };
};

// ==========================================
// 4. STOCK & REFILLS
// ==========================================

export const getStockOverview = async (patientId) => {
  const meds = await getMedications(patientId, true);
  const lowStock = meds.filter((m) => (m.stock?.currentQuantity || 0) <= (m.stock?.lowStockThreshold || 5));
  return {
    medications: meds,
    lowStockCount: lowStock.length,
    lowStockMedications: lowStock
  };
};

export const addRefill = async (patientId, medicationId, quantityAdded, notes = '', recordedBy = null) => {
  const medRef = doc(db, 'medications', medicationId);
  const medSnap = await getDoc(medRef);
  if (!medSnap.exists()) throw new Error('Medication not found');

  const med = medSnap.data();
  const prevQty = med.stock?.currentQuantity || 0;
  const newQty = prevQty + Number(quantityAdded);
  const now = new Date().toISOString();

  await updateDoc(medRef, {
    'stock.currentQuantity': newQty,
    'stock.lastStockUpdate': now
  });

  const refillRef = doc(collection(db, 'refillHistory'));
  const record = {
    _id: refillRef.id,
    id: refillRef.id,
    patientId,
    medicationId,
    quantityAdded: Number(quantityAdded),
    previousQuantity: prevQty,
    newQuantity: newQty,
    notes,
    recordedBy: recordedBy || patientId,
    refillDate: now
  };
  await setDoc(refillRef, record);
  return record;
};

export const getRefillHistory = async (patientId) => {
  const snap = await getDocs(collection(db, 'refillHistory'));
  const history = [];
  const meds = await getMedications(patientId);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  snap.forEach((d) => {
    const data = d.data();
    if (data.patientId === patientId) {
      history.push({
        _id: d.id,
        id: d.id,
        ...data,
        medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' }
      });
    }
  });

  history.sort((a, b) => new Date(b.refillDate || 0) - new Date(a.refillDate || 0));
  return { history, pagination: { total: history.length, page: 1, limit: history.length, totalPages: 1 } };
};

// ==========================================
// 5. CAREGIVER COORDINATION
// ==========================================

export const inviteCaregiver = async (patientUser, invitedEmail) => {
  const normalizedEmail = invitedEmail.toLowerCase().trim();
  if (normalizedEmail === patientUser.email.toLowerCase()) {
    throw new Error('You cannot invite yourself as a caregiver.');
  }

  // Check if caregiver user exists in Firestore
  const userQ = query(collection(db, 'users'), where('email', '==', normalizedEmail));
  const userSnap = await getDocs(userQ);
  const caregiverUser = !userSnap.empty ? userSnap.docs[0].data() : null;

  const relRef = doc(collection(db, 'caregiverRelationships'));
  const relationship = {
    _id: relRef.id,
    id: relRef.id,
    patientId: patientUser._id || patientUser.uid,
    caregiverId: caregiverUser ? caregiverUser._id || caregiverUser.uid : null,
    invitedEmail: normalizedEmail,
    status: 'pending',
    permissions: {
      viewSchedules: true,
      viewAdherence: true,
      receiveMissedDoseAlerts: true,
      receiveLowStockAlerts: true
    },
    patientConsentGranted: true,
    invitedAt: new Date().toISOString()
  };

  await setDoc(relRef, relationship);

  // Send in-app notification to caregiver if already registered
  if (caregiverUser) {
    await sendNotification({
      recipientId: caregiverUser._id || caregiverUser.uid,
      patientId: patientUser._id || patientUser.uid,
      type: 'invitation',
      channel: 'in_app',
      message: `${patientUser.name} has invited you to connect as their caregiver on CareSync.`
    });
  }

  return relationship;
};

export const getCaregiverInvitations = async (userEmail, userId) => {
  const normalizedEmail = (userEmail || '').toLowerCase().trim();
  const snap = await getDocs(collection(db, 'caregiverRelationships'));
  const invitations = [];

  for (const d of snap.docs) {
    const rel = d.data();
    if (
      rel.status === 'pending' &&
      (rel.invitedEmail === normalizedEmail || (userId && rel.caregiverId === userId))
    ) {
      const pDoc = await getDoc(doc(db, 'users', rel.patientId));
      invitations.push({
        _id: d.id,
        id: d.id,
        ...rel,
        patientId: pDoc.exists() ? { _id: pDoc.id, ...pDoc.data() } : { _id: rel.patientId, name: 'Family Member', email: rel.invitedEmail }
      });
    }
  }

  return invitations;
};

export const respondToInvitation = async (relationshipId, action, caregiverUser) => {
  const ref = doc(db, 'caregiverRelationships', relationshipId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Invitation not found');

  const rel = snap.data();
  const isAccepted = action === 'accept';
  const now = new Date().toISOString();

  await updateDoc(ref, {
    caregiverId: caregiverUser._id || caregiverUser.uid,
    status: isAccepted ? 'accepted' : 'rejected',
    acceptedAt: isAccepted ? now : null
  });

  // Notify patient
  await sendNotification({
    recipientId: rel.patientId,
    patientId: rel.patientId,
    type: 'invitation',
    channel: 'in_app',
    message: `${caregiverUser.name} has ${action}ed your caregiver invitation.`
  });

  return { ...rel, status: isAccepted ? 'accepted' : 'rejected' };
};

export const getLinkedPatients = async (caregiverId) => {
  if (!caregiverId) return [];
  const snap = await getDocs(collection(db, 'caregiverRelationships'));
  const list = [];

  for (const d of snap.docs) {
    const rel = d.data();
    if (rel.caregiverId === caregiverId && rel.status === 'accepted') {
      const pDoc = await getDoc(doc(db, 'users', rel.patientId));
      list.push({
        _id: d.id,
        id: d.id,
        ...rel,
        patientId: pDoc.exists() ? { _id: pDoc.id, ...pDoc.data() } : { _id: rel.patientId, name: 'Patient' }
      });
    }
  }

  return list;
};

export const getLinkedCaregivers = async (patientId) => {
  if (!patientId) return [];
  const snap = await getDocs(collection(db, 'caregiverRelationships'));
  const list = [];

  for (const d of snap.docs) {
    const rel = d.data();
    if (rel.patientId === patientId && rel.status !== 'revoked') {
      let cgData = null;
      if (rel.caregiverId) {
        const cgDoc = await getDoc(doc(db, 'users', rel.caregiverId));
        if (cgDoc.exists()) cgData = { _id: cgDoc.id, ...cgDoc.data() };
      }
      list.push({
        _id: d.id,
        id: d.id,
        ...rel,
        caregiverId: cgData || { email: rel.invitedEmail, name: rel.invitedEmail }
      });
    }
  }

  return list;
};

export const updateConsentAndPermissions = async (relationshipId, consent, permissions) => {
  const ref = doc(db, 'caregiverRelationships', relationshipId);
  const updates = { updatedAt: new Date().toISOString() };
  if (consent !== undefined) updates.patientConsentGranted = consent;
  if (permissions) {
    if (permissions.viewSchedules !== undefined) updates['permissions.viewSchedules'] = permissions.viewSchedules;
    if (permissions.viewAdherence !== undefined) updates['permissions.viewAdherence'] = permissions.viewAdherence;
    if (permissions.receiveMissedDoseAlerts !== undefined) updates['permissions.receiveMissedDoseAlerts'] = permissions.receiveMissedDoseAlerts;
    if (permissions.receiveLowStockAlerts !== undefined) updates['permissions.receiveLowStockAlerts'] = permissions.receiveLowStockAlerts;
  }
  await updateDoc(ref, updates);
};

export const unlinkCaregiver = async (relationshipId) => {
  const ref = doc(db, 'caregiverRelationships', relationshipId);
  await updateDoc(ref, {
    status: 'revoked',
    patientConsentGranted: false,
    revokedAt: new Date().toISOString()
  });
};

// ==========================================
// 6. NOTIFICATIONS
// ==========================================

export const sendNotification = async ({ recipientId, patientId, type, channel = 'in_app', message }) => {
  const ref = doc(collection(db, 'notificationLogs'));
  const notif = {
    _id: ref.id,
    id: ref.id,
    recipientId,
    patientId: patientId || null,
    type: type || 'reminder',
    channel,
    message,
    status: 'delivered',
    isRead: false,
    createdAt: new Date().toISOString()
  };
  await setDoc(ref, notif);
  return notif;
};

export const getNotifications = async (userId) => {
  if (!userId) return [];
  const snap = await getDocs(collection(db, 'notificationLogs'));
  const list = [];
  snap.forEach((d) => {
    const data = d.data();
    if (data.recipientId === userId) {
      list.push({ _id: d.id, id: d.id, ...data });
    }
  });
  list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return list;
};

export const markNotificationRead = async (notifId) => {
  const ref = doc(db, 'notificationLogs', notifId);
  await updateDoc(ref, { isRead: true });
};

export const markAllNotificationsRead = async (userId) => {
  const notifs = await getNotifications(userId);
  await Promise.all(
    notifs.filter((n) => !n.isRead).map((n) => updateDoc(doc(db, 'notificationLogs', n._id), { isRead: true }))
  );
};

// ==========================================
// 7. DEMO SEEDER FOR FIRESTORE
// ==========================================

export const seedFirestoreDemoData = async () => {
  try {
    const patientSnap = await getDoc(doc(db, 'users', 'demo_patient'));
    if (patientSnap.exists()) {
      return; // already seeded
    }

    console.log('[Firestore] Seeding demo healthcare records...');

    // 1. Demo Patient & Caregiver
    const demoPatient = {
      _id: 'demo_patient',
      uid: 'demo_patient',
      name: 'Alice Patient',
      email: 'demo.patient@caresync.com',
      role: 'patient',
      phone: '+15551234567',
      timeZone: 'UTC',
      dateOfBirth: '1985-06-15',
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'users', 'demo_patient'), demoPatient);

    const demoCaregiver = {
      _id: 'demo_caregiver',
      uid: 'demo_caregiver',
      name: 'Bob Caregiver',
      email: 'demo.caregiver@caresync.com',
      role: 'caregiver',
      phone: '+15559876543',
      timeZone: 'UTC',
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'users', 'demo_caregiver'), demoCaregiver);

    // 2. Link Patient & Caregiver
    const rel = {
      _id: 'demo_rel',
      id: 'demo_rel',
      patientId: 'demo_patient',
      caregiverId: 'demo_caregiver',
      invitedEmail: 'demo.caregiver@caresync.com',
      status: 'accepted',
      permissions: {
        viewSchedules: true,
        viewAdherence: true,
        receiveMissedDoseAlerts: true,
        receiveLowStockAlerts: true
      },
      patientConsentGranted: true,
      invitedAt: new Date().toISOString(),
      acceptedAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'caregiverRelationships', 'demo_rel'), rel);

    // 3. Demo Medications
    const med1 = {
      _id: 'med_metformin',
      id: 'med_metformin',
      patientId: 'demo_patient',
      name: 'Metformin HCl',
      dosageAmount: 500,
      dosageUnit: 'mg',
      form: 'tablet',
      instructions: 'Take with morning and evening meal',
      startDate: formatDateStr(),
      stock: { currentQuantity: 45, quantityPerDose: 1, lowStockThreshold: 10, lastStockUpdate: new Date().toISOString() },
      isActive: true,
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'medications', 'med_metformin'), med1);

    const med2 = {
      _id: 'med_lisinopril',
      id: 'med_lisinopril',
      patientId: 'demo_patient',
      name: 'Lisinopril',
      dosageAmount: 10,
      dosageUnit: 'mg',
      form: 'tablet',
      instructions: 'Take every morning with full glass of water',
      startDate: formatDateStr(),
      stock: { currentQuantity: 4, quantityPerDose: 1, lowStockThreshold: 7, lastStockUpdate: new Date().toISOString() },
      isActive: true,
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'medications', 'med_lisinopril'), med2);

    // 4. Schedules
    await setDoc(doc(db, 'schedules', 'sched_metformin'), {
      _id: 'sched_metformin',
      id: 'sched_metformin',
      patientId: 'demo_patient',
      medicationId: 'med_metformin',
      timesOfDay: ['08:00', '20:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      gracePeriodMinutes: 60,
      isActive: true,
      createdAt: new Date().toISOString()
    });

    await setDoc(doc(db, 'schedules', 'sched_lisinopril'), {
      _id: 'sched_lisinopril',
      id: 'sched_lisinopril',
      patientId: 'demo_patient',
      medicationId: 'med_lisinopril',
      timesOfDay: ['08:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      gracePeriodMinutes: 60,
      isActive: true,
      createdAt: new Date().toISOString()
    });

    // 5. Generate doses
    await generateDosesForPatient('demo_patient');
    console.log('[Firestore] Demo records successfully seeded!');
  } catch (err) {
    console.warn('[Firestore] Demo seeding note:', err.message);
  }
};

