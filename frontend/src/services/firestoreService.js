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

  let uid = null;

  // Try Firebase Auth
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
      throw new Error(err.message || 'Invalid email or password.');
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
    role: 'patient',
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, 'users', uid), fallbackUser);
  return fallbackUser;
};

export const getUserProfile = async (uid) => {
  if (!uid) return null;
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
  const q = query(collection(db, 'medications'), where('patientId', '==', patientId));
  const snap = await getDocs(q);
  const meds = [];
  snap.forEach((d) => {
    const data = d.data();
    if (!activeOnly || data.isActive !== false) {
      meds.push({ _id: d.id, id: d.id, ...data });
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
    dosageAmount: Number(medData.dosageAmount) || 0,
    dosageUnit: medData.dosageUnit || 'mg',
    form: medData.form || 'tablet',
    instructions: medData.instructions || '',
    foodTiming: medData.foodTiming || 'anytime',
    startDate: medData.startDate || formatDateStr(),
    endDate: medData.endDate || null,
    prescribingDoctor: medData.prescribingDoctor || '',
    stock: {
      currentQuantity: Number(medData.stock?.currentQuantity ?? 30),
      quantityPerDose: Number(medData.stock?.quantityPerDose ?? 1),
      lowStockThreshold: Number(medData.stock?.lowStockThreshold ?? 5),
      lastStockUpdate: now
    },
    isActive: true,
    createdAt: now
  };

  await setDoc(docRef, newMed);

  // Automatically create schedule
  const timesOfDay = medData.schedule?.timesOfDay?.length ? medData.schedule.timesOfDay : ['08:00'];
  const daysOfWeek = medData.schedule?.daysOfWeek || [0, 1, 2, 3, 4, 5, 6];
  const graceMinutes = Number(medData.schedule?.gracePeriodMinutes || 60);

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
    foodTiming: medData.foodTiming || 'anytime',
    timingMode: medData.schedule?.timingMode || 'exact',
    timingSlots: medData.schedule?.timingSlots || [],
    isActive: true,
    createdAt: now
  };
  await setDoc(schedRef, newSched);

  // Force fresh dose generation for the new schedule
  await generateDosesForPatient(patientId, true);

  return newMed;
};

export const updateMedication = async (medId, updates) => {
  const ref = doc(db, 'medications', medId);
  const medSnap = await getDoc(ref);
  if (!medSnap.exists()) throw new Error('Medication not found');
  const existingMed = medSnap.data();

  const cleanUpdates = { ...updates, updatedAt: new Date().toISOString() };
  delete cleanUpdates.schedule;
  await updateDoc(ref, cleanUpdates);

  // If schedule updates were passed, update the associated schedule document
  if (updates.schedule) {
    const schedSnap = await getDocs(collection(db, 'schedules'));
    let schedFound = false;
    for (const d of schedSnap.docs) {
      const s = d.data();
      if (s.medicationId === medId && s.isActive !== false) {
        schedFound = true;
        await updateDoc(doc(db, 'schedules', d.id), {
          timesOfDay: updates.schedule.timesOfDay || s.timesOfDay,
          daysOfWeek: updates.schedule.daysOfWeek || s.daysOfWeek,
          gracePeriodMinutes: Number(updates.schedule.gracePeriodMinutes || s.gracePeriodMinutes || 60),
          foodTiming: updates.foodTiming || updates.schedule.foodTiming || s.foodTiming || 'anytime',
          timingMode: updates.schedule.timingMode || s.timingMode || 'exact',
          timingSlots: updates.schedule.timingSlots || s.timingSlots || [],
          updatedAt: new Date().toISOString()
        });
      }
    }

    if (!schedFound && updates.schedule.timesOfDay?.length) {
      const newSchedRef = doc(collection(db, 'schedules'));
      await setDoc(newSchedRef, {
        _id: newSchedRef.id,
        id: newSchedRef.id,
        patientId: existingMed.patientId,
        medicationId: medId,
        timesOfDay: updates.schedule.timesOfDay,
        daysOfWeek: updates.schedule.daysOfWeek || [0, 1, 2, 3, 4, 5, 6],
        gracePeriodMinutes: Number(updates.schedule.gracePeriodMinutes || 60),
        isActive: true,
        createdAt: new Date().toISOString()
      });
    }

    if (existingMed.patientId) {
      await generateDosesForPatient(existingMed.patientId, true);
    }
  }

  const updatedSnap = await getDoc(ref);
  return { _id: updatedSnap.id, id: updatedSnap.id, ...updatedSnap.data() };
};

export const deleteMedication = async (medId) => {
  const ref = doc(db, 'medications', medId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const med = snap.data();

  await updateDoc(ref, { isActive: false, updatedAt: new Date().toISOString() });

  // Deactivate all associated schedules
  const schedSnap = await getDocs(collection(db, 'schedules'));
  for (const d of schedSnap.docs) {
    const s = d.data();
    if (s.medicationId === medId) {
      await updateDoc(doc(db, 'schedules', d.id), { isActive: false, updatedAt: new Date().toISOString() });
    }
  }

  if (med.patientId) {
    await generateDosesForPatient(med.patientId, true);
  }
};

export const getSchedules = async (patientId) => {
  if (!patientId) return [];
  const [schedSnap, meds] = await Promise.all([
    getDocs(query(collection(db, 'schedules'), where('patientId', '==', patientId))),
    getMedications(patientId)
  ]);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const schedules = [];
  schedSnap.forEach((d) => {
    const data = d.data();
    if (data.isActive !== false) {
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
    foodTiming: schedData.foodTiming || 'anytime',
    timingMode: schedData.timingMode || 'exact',
    timingSlots: schedData.timingSlots || [],
    isActive: true,
    createdAt: now
  };
  await setDoc(ref, schedule);
  await generateDosesForPatient(patientId, true);
  return schedule;
};

// ==========================================
// 3. DOSE ADHERENCE & DOSE LOGS
// ==========================================

const lastGeneratedTimestamps = new Map();

export const generateDosesForPatient = async (patientId, force = false) => {
  if (!patientId) return { generated: 0 };

  const todayStr = formatDateStr();
  const cacheKey = `${patientId}_${todayStr}`;
  const lastRun = lastGeneratedTimestamps.get(cacheKey);
  const nowEpoch = Date.now();

  if (!force && lastRun && (nowEpoch - lastRun < 5 * 60 * 1000)) {
    return { generated: 0, cached: true };
  }

  const meds = await getMedications(patientId, true);
  if (!meds.length) return { generated: 0 };
  const activeMedIds = new Set(meds.map((m) => m._id));

  const [schedulesSnap, doseSnap] = await Promise.all([
    getDocs(query(collection(db, 'schedules'), where('patientId', '==', patientId))),
    getDocs(query(collection(db, 'doseLogs'), where('patientId', '==', patientId)))
  ]);
  const schedules = [];
  schedulesSnap.forEach((d) => {
    const s = d.data();
    if (s.isActive !== false && activeMedIds.has(s.medicationId)) {
      schedules.push({ _id: d.id, ...s });
    }
  });
  if (!schedules.length) return { generated: 0 };

  const existingDoseMap = new Map();
  doseSnap.forEach((d) => {
    existingDoseMap.set(d.id, d.data());
  });

  const daysOffset = [-1, 0, 1];
  const now = new Date();
  let count = 0;
  const writePromises = [];

  for (const offset of daysOffset) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + offset);
    const dayOfWeek = targetDate.getDay();
    const dateStr = formatDateStr(targetDate);

    for (const sched of schedules) {
      if (!sched.daysOfWeek.includes(dayOfWeek)) continue;
      if (sched.startDate && dateStr < sched.startDate) continue;
      if (sched.endDate && dateStr > sched.endDate) continue;

      for (const timeStr of sched.timesOfDay) {
        const [hh, mm] = timeStr.split(':').map(Number);
        const schedTime = new Date(targetDate);
        schedTime.setHours(hh, mm, 0, 0);

        const doseDocId = `dose_${patientId}_${sched.medicationId}_${dateStr}_${timeStr.replace(':', '')}`;
        const existing = existingDoseMap.get(doseDocId);

        let initialStatus = 'upcoming';
        const graceMs = (sched.gracePeriodMinutes || 60) * 60 * 1000;
        const dueEpoch = schedTime.getTime();

        if (now.getTime() > dueEpoch + graceMs) {
          initialStatus = 'missed';
        } else if (now.getTime() >= dueEpoch) {
          initialStatus = 'pending';
        }

        if (!existing) {
          const doseData = {
            _id: doseDocId,
            id: doseDocId,
            patientId,
            medicationId: sched.medicationId,
            scheduleId: sched._id,
            scheduledTime: schedTime.toISOString(),
            status: initialStatus,
            createdAt: new Date().toISOString()
          };
          existingDoseMap.set(doseDocId, doseData);
          writePromises.push(setDoc(doc(db, 'doseLogs', doseDocId), doseData));
          count++;
        } else if (existing.status !== 'taken') {
          const shouldBeStatus = now.getTime() > dueEpoch + graceMs ? 'missed' : now.getTime() >= dueEpoch ? 'pending' : 'upcoming';
          if (existing.status !== shouldBeStatus) {
            existing.status = shouldBeStatus;
            writePromises.push(updateDoc(doc(db, 'doseLogs', doseDocId), { status: shouldBeStatus }));
          }
        }
      }
    }
  }

  if (writePromises.length > 0) {
    await Promise.all(writePromises);
  }

  lastGeneratedTimestamps.set(cacheKey, nowEpoch);
  return { generated: count };
};

export const getTodayDoses = async (patientId) => {
  if (!patientId) {
    return { doses: [], summary: { total: 0, taken: 0, pending: 0, missed: 0, upcoming: 0, completionPercentage: 100 } };
  }

  await generateDosesForPatient(patientId);

  // Parallel fetch with targeted patientId queries
  const [meds, schedSnap, snap] = await Promise.all([
    getMedications(patientId),
    getDocs(query(collection(db, 'schedules'), where('patientId', '==', patientId))),
    getDocs(query(collection(db, 'doseLogs'), where('patientId', '==', patientId)))
  ]);

  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const schedsMap = {};
  schedSnap.forEach((d) => {
    schedsMap[d.id] = { _id: d.id, id: d.id, ...d.data() };
  });

  const todayStr = formatDateStr(new Date());
  const nowMs = Date.now();
  const doses = [];

  snap.forEach((d) => {
    const data = d.data();
    const scheduledDateStr = formatDateStr(new Date(data.scheduledTime));
    if (scheduledDateStr === todayStr) {
      const med = medsMap[data.medicationId];
      const sched = schedsMap[data.scheduleId];
      const schedTimeHHMM = new Date(data.scheduledTime).toTimeString().slice(0, 5);
      const isScheduleValid =
        med &&
        med.isActive !== false &&
        sched &&
        sched.isActive !== false &&
        (!Array.isArray(sched.timesOfDay) || sched.timesOfDay.includes(schedTimeHHMM));

      // Keep already taken historical doses, otherwise only active matching schedule times
      if (data.status !== 'taken' && !isScheduleValid) {
        return;
      }

      // Compute real-time effective status so UI & reminder checks are never stale due to 5-min cache
      let effectiveStatus = data.status;
      if (effectiveStatus !== 'taken') {
        const dueMs = new Date(data.scheduledTime).getTime();
        const graceMs = Number(sched?.gracePeriodMinutes || 60) * 60 * 1000;
        if (nowMs > dueMs + graceMs) {
          effectiveStatus = 'missed';
        } else if (nowMs >= dueMs) {
          effectiveStatus = 'pending';
        } else {
          effectiveStatus = 'upcoming';
        }
      }

      doses.push({
        _id: d.id,
        id: d.id,
        ...data,
        status: effectiveStatus,
        medicationId: med || { _id: data.medicationId, name: 'Medication' },
        scheduleId: sched || null
      });
    }
  });

  doses.sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime));

  const total = doses.length;
  const taken = doses.filter((d) => d.status === 'taken').length;
  const pending = doses.filter((d) => d.status === 'pending').length;
  const missed = doses.filter((d) => d.status === 'missed').length;
  const upcoming = doses.filter((d) => d.status === 'upcoming').length;
  const completionPercentage = total > 0 ? Math.round((taken / total) * 100) : 0;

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
    return dose;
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
    const qtyPerDose = Number(med.stock?.quantityPerDose || 1);
    const currentQty = Number(med.stock?.currentQuantity || 0);
    const newQty = Math.max(0, currentQty - qtyPerDose);
    const threshold = Number(med.stock?.lowStockThreshold || 5);

    await updateDoc(medRef, {
      'stock.currentQuantity': newQty,
      'stock.lastStockUpdate': now
    });

    if (newQty <= threshold) {
      await sendNotification({
        recipientId: dose.patientId,
        patientId: dose.patientId,
        type: 'low_stock',
        channel: 'in_app',
        message: `Low Stock Alert: ${med.name} has only ${newQty} remaining (threshold: ${threshold}). Please request a refill.`
      });

      const caregivers = await getLinkedCaregivers(dose.patientId);
      for (const cg of caregivers) {
        if (cg.permissions?.receiveLowStockAlerts && cg.caregiverId?._id) {
          await sendNotification({
            recipientId: cg.caregiverId._id,
            patientId: dose.patientId,
            type: 'low_stock',
            channel: 'in_app',
            message: `Caregiver Alert: Patient's medication ${med.name} is running low (${newQty} remaining).`
          });
        }
      }
    }

    const caregivers = await getLinkedCaregivers(dose.patientId);
    for (const cg of caregivers) {
      if (cg.permissions?.viewAdherence && cg.caregiverId?._id) {
        await sendNotification({
          recipientId: cg.caregiverId._id,
          patientId: dose.patientId,
          type: 'dose_taken',
          channel: 'in_app',
          message: `Dose Taken: ${med.name} was confirmed as taken at ${new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
        });
      }
    }
  }

  return { ...dose, status: 'taken', takenAt: now };
};

export const getDoseHistory = async (patientId, days = 14) => {
  if (!patientId) return { doses: [], pagination: {} };
  const [meds, snap] = await Promise.all([
    getMedications(patientId),
    getDocs(query(collection(db, 'doseLogs'), where('patientId', '==', patientId)))
  ]);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const doses = [];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  snap.forEach((d) => {
    const data = d.data();
    const dt = new Date(data.scheduledTime);
    if (dt >= cutoff) {
      doses.push({
        _id: d.id,
        id: d.id,
        ...data,
        medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' }
      });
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

  const chartData = Object.values(dayMap).map((item) => ({
    ...item,
    adherenceRate: item.total > 0 ? Math.round((item.taken / item.total) * 100) : 0
  }));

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
  const prevQty = Number(med.stock?.currentQuantity || 0);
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
  if (!patientId) return { history: [], pagination: {} };
  const [meds, snap] = await Promise.all([
    getMedications(patientId),
    getDocs(query(collection(db, 'refillHistory'), where('patientId', '==', patientId)))
  ]);
  const medsMap = {};
  meds.forEach((m) => { medsMap[m._id] = m; });

  const history = [];
  snap.forEach((d) => {
    const data = d.data();
    history.push({
      _id: d.id,
      id: d.id,
      ...data,
      medicationId: medsMap[data.medicationId] || { _id: data.medicationId, name: 'Medication' }
    });
  });

  history.sort((a, b) => new Date(b.refillDate || 0) - new Date(a.refillDate || 0));
  return { history, pagination: { total: history.length, page: 1, limit: history.length, totalPages: 1 } };
};

// ==========================================
// 5. CAREGIVER COORDINATION & QR CODE LINKING
// ==========================================

export const inviteCaregiver = async (patientUser, invitedEmail) => {
  const normalizedEmail = (invitedEmail || '').toLowerCase().trim();
  if (normalizedEmail === patientUser.email.toLowerCase()) {
    throw new Error('You cannot invite yourself as a caregiver.');
  }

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

// Generate a short-lived, secure QR invite token for Patient
export const generateQrInvite = async (patientUser, expiresInMinutes = 15) => {
  const patientId = patientUser._id || patientUser.uid;
  const token = 'cs_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  const expiresAt = Date.now() + expiresInMinutes * 60 * 1000;

  const qrRecord = {
    _id: token,
    id: token,
    token,
    type: 'caresync_invite',
    patientId,
    patientName: patientUser.name || 'Patient',
    patientEmail: patientUser.email,
    expiresAt,
    status: 'active',
    createdAt: new Date().toISOString()
  };

  await setDoc(doc(db, 'qrInviteTokens', token), qrRecord);

  const qrPayload = JSON.stringify({
    type: 'caresync_invite',
    token,
    patientId,
    patientName: patientUser.name || 'Patient',
    expiresAt
  });

  return {
    token,
    qrPayload,
    expiresAt,
    expiresInMinutes
  };
};

// Scan and link Caregiver to Patient via QR Code
export const scanAndLinkCaregiver = async (caregiverUser, qrPayloadString) => {
  let payload;
  try {
    payload = typeof qrPayloadString === 'string' ? JSON.parse(qrPayloadString) : qrPayloadString;
  } catch {
    throw new Error('Invalid QR code format. Please scan a valid CareSync invite code.');
  }

  if (!payload || payload.type !== 'caresync_invite' || !payload.token || !payload.patientId) {
    throw new Error('This QR code is not a valid CareSync patient invitation.');
  }

  const caregiverId = caregiverUser._id || caregiverUser.uid;

  // 1. Prevent patient linking to themselves
  if (payload.patientId === caregiverId) {
    throw new Error('You cannot link your own account as a caregiver.');
  }

  // 2. Check token expiration
  if (Date.now() > payload.expiresAt) {
    throw new Error('This QR code has expired. Please ask the patient to generate a fresh QR code.');
  }

  // 3. Verify token in Firestore
  const tokenDocRef = doc(db, 'qrInviteTokens', payload.token);
  const tokenSnap = await getDoc(tokenDocRef);
  if (!tokenSnap.exists() || tokenSnap.data()?.status !== 'active') {
    throw new Error('This invite QR code has already been used or revoked.');
  }

  // 4. Check if already linked using deterministic relationship doc ID
  const relDocId = `rel_${payload.patientId}_${caregiverId}`;
  const relRef = doc(db, 'caregiverRelationships', relDocId);
  const relSnap = await getDoc(relRef);
  if (relSnap.exists() && relSnap.data()?.status === 'accepted') {
    throw new Error('You are already connected to this patient account.');
  }

  // Also query in case legacy random-ID relationship exists
  const relQuery = query(
    collection(db, 'caregiverRelationships'),
    where('patientId', '==', payload.patientId),
    where('caregiverId', '==', caregiverId)
  );
  const existingRelsSnap = await getDocs(relQuery);
  for (const d of existingRelsSnap.docs) {
    if (d.data()?.status === 'accepted') {
      throw new Error('You are already connected to this patient account.');
    }
  }

  // 5. Create or activate caregiver relationship with deterministic ID
  const newRel = {
    _id: relDocId,
    id: relDocId,
    patientId: payload.patientId,
    caregiverId,
    invitedEmail: caregiverUser.email,
    status: 'accepted',
    permissions: {
      viewSchedules: true,
      viewAdherence: true,
      receiveMissedDoseAlerts: true,
      receiveLowStockAlerts: true
    },
    patientConsentGranted: true,
    linkedVia: 'qr_code',
    invitedAt: new Date().toISOString(),
    acceptedAt: new Date().toISOString()
  };

  await setDoc(relRef, newRel);

  // Mark QR token as used
  await updateDoc(tokenDocRef, {
    status: 'used',
    usedBy: caregiverId,
    usedAt: new Date().toISOString()
  });

  // Notify Patient
  await sendNotification({
    recipientId: payload.patientId,
    patientId: payload.patientId,
    type: 'invitation',
    channel: 'in_app',
    message: `${caregiverUser.name || 'Caregiver'} has connected to your care network via QR code.`
  });

  // Notify Caregiver
  await sendNotification({
    recipientId: caregiverId,
    patientId: payload.patientId,
    type: 'invitation',
    channel: 'in_app',
    message: `You are now connected to ${payload.patientName || 'Patient'}. You can view their medication schedule.`
  });

  return newRel;
};

export const getCaregiverInvitations = async (userEmail, userId) => {
  const normalizedEmail = (userEmail || '').toLowerCase().trim();
  const snap = await getDocs(
    query(collection(db, 'caregiverRelationships'), where('status', '==', 'pending'))
  );
  const matchingRels = [];
  snap.forEach((d) => {
    const rel = d.data();
    if (rel.invitedEmail === normalizedEmail || (userId && rel.caregiverId === userId)) {
      matchingRels.push({ docId: d.id, ...rel });
    }
  });

  const patientDocs = await Promise.all(
    matchingRels.map((rel) => getDoc(doc(db, 'users', rel.patientId)).catch(() => null))
  );

  const invitations = [];
  for (let i = 0; i < matchingRels.length; i++) {
    const rel = matchingRels[i];
    const pDoc = patientDocs[i];
    invitations.push({
      _id: rel.docId || rel._id || rel.id,
      id: rel.docId || rel._id || rel.id,
      ...rel,
      patientId: pDoc && pDoc.exists()
        ? { _id: pDoc.id, ...pDoc.data() }
        : { _id: rel.patientId, name: 'Family Member', email: rel.invitedEmail }
    });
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
  const snap = await getDocs(
    query(
      collection(db, 'caregiverRelationships'),
      where('caregiverId', '==', caregiverId)
    )
  );

  // Automatic deduplication: ensure each patient only appears once
  const seenPatients = new Set();
  const acceptedRels = [];
  snap.forEach((d) => {
    const rel = d.data();
    if (rel.status === 'accepted' && rel.patientId && !seenPatients.has(rel.patientId)) {
      seenPatients.add(rel.patientId);
      acceptedRels.push({ docId: d.id, ...rel });
    }
  });

  // Parallel patient user fetches
  const patientDocs = await Promise.all(
    acceptedRels.map((rel) => getDoc(doc(db, 'users', rel.patientId)).catch(() => null))
  );

  const list = [];
  for (let i = 0; i < acceptedRels.length; i++) {
    const rel = acceptedRels[i];
    const pDoc = patientDocs[i];
    list.push({
      _id: rel.docId || rel._id || rel.id,
      id: rel.docId || rel._id || rel.id,
      ...rel,
      patientId: pDoc && pDoc.exists()
        ? { _id: pDoc.id, ...pDoc.data() }
        : { _id: rel.patientId, name: 'Patient' }
    });
  }

  return list;
};

export const getLinkedCaregivers = async (patientId) => {
  if (!patientId) return [];
  const snap = await getDocs(
    query(
      collection(db, 'caregiverRelationships'),
      where('patientId', '==', patientId)
    )
  );

  // Automatic deduplication: ensure each caregiver only appears once
  const seenCaregivers = new Set();
  const activeRels = [];
  snap.forEach((d) => {
    const rel = d.data();
    const cgKey = rel.caregiverId || rel.invitedEmail;
    if (rel.status !== 'revoked' && cgKey && !seenCaregivers.has(cgKey)) {
      seenCaregivers.add(cgKey);
      activeRels.push({ docId: d.id, ...rel });
    }
  });

  // Parallel caregiver user fetches
  const cgDocs = await Promise.all(
    activeRels.map((rel) =>
      rel.caregiverId
        ? getDoc(doc(db, 'users', rel.caregiverId)).catch(() => null)
        : Promise.resolve(null)
    )
  );

  const list = [];
  for (let i = 0; i < activeRels.length; i++) {
    const rel = activeRels[i];
    const cgDoc = cgDocs[i];
    let cgData = null;
    if (cgDoc && cgDoc.exists()) {
      cgData = { _id: cgDoc.id, ...cgDoc.data() };
    }
    list.push({
      _id: rel.docId || rel._id || rel.id,
      id: rel.docId || rel._id || rel.id,
      ...rel,
      caregiverId: cgData || { email: rel.invitedEmail, name: rel.invitedEmail }
    });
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
// 6. NOTIFICATIONS & SCHEDULED REMINDER SYNC
// ==========================================

export const sendNotification = async ({ recipientId, patientId, type, channel = 'in_app', message, customId = null }) => {
  const ref = customId ? doc(db, 'notificationLogs', customId) : doc(collection(db, 'notificationLogs'));
  if (customId) {
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        return { _id: existing.id, id: existing.id, ...existing.data(), alreadySent: true };
      }
    } catch (_) {}
  }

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

/**
 * Evaluates today's active scheduled doses for a patient in real time:
 * - Forces fresh dose generation if stale or empty
 * - Transitions upcoming -> pending -> missed in Firestore
 * - Returns currently due doses ready for reminder alerts & upcoming doses for timer arming
 * - Escalates missed doses (past gracePeriodMinutes) to linked caregivers once per dose
 */
export const syncScheduledDoseReminders = async (patientId, patientName = 'Patient') => {
  if (!patientId) return { dueReminders: [], upcomingDoses: [], missedEscalated: 0 };

  await generateDosesForPatient(patientId, true);
  const { doses } = await getTodayDoses(patientId);

  const nowMs = Date.now();
  const dueReminders = [];
  const upcomingDoses = [];
  const missedToEscalate = [];
  const statusUpdates = [];

  for (const dose of doses) {
    if (dose.status === 'taken') continue;

    const dueMs = new Date(dose.scheduledTime).getTime();
    const graceMin = Number(dose.scheduleId?.gracePeriodMinutes || 60);
    const graceMs = graceMin * 60 * 1000;

    if (nowMs < dueMs) {
      upcomingDoses.push(dose);
    } else if (nowMs <= dueMs + graceMs) {
      dueReminders.push(dose);
      statusUpdates.push(
        updateDoc(doc(db, 'doseLogs', dose._id), { status: 'pending' }).catch(() => {})
      );
    } else {
      statusUpdates.push(
        updateDoc(doc(db, 'doseLogs', dose._id), { status: 'missed' }).catch(() => {})
      );
      if (!dose.caregiverNotified && (nowMs - (dueMs + graceMs) <= 18 * 60 * 60 * 1000)) {
        missedToEscalate.push(dose);
      }
    }
  }

  if (statusUpdates.length > 0) {
    await Promise.all(statusUpdates);
  }

  let missedEscalated = 0;
  if (missedToEscalate.length > 0) {
    const caregivers = await getLinkedCaregivers(patientId).catch(() => []);
    for (const dose of missedToEscalate) {
      const med = dose.medicationId || {};
      const timeFormatted = new Date(dose.scheduledTime).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit'
      });

      // Notify patient about missed dose
      await sendNotification({
        recipientId: patientId,
        patientId,
        type: 'missed_dose',
        channel: 'in_app',
        customId: `notif_missed_${dose._id}_${patientId}`,
        message: `Missed Dose: ${med.name || 'Medication'} scheduled for ${timeFormatted} was missed.`
      }).catch(() => {});

      // Notify caregivers who have consent & missed dose alert permission
      for (const cg of caregivers) {
        const cgId = cg.caregiverId?._id || cg.caregiverId?.uid;
        if (cgId && cg.patientConsentGranted !== false && cg.permissions?.receiveMissedDoseAlerts) {
          await sendNotification({
            recipientId: cgId,
            patientId,
            type: 'missed_dose',
            channel: 'in_app',
            customId: `notif_missed_${dose._id}_${cgId}`,
            message: `Missed Dose Alert: ${patientName} missed ${med.name || 'Medication'} scheduled at ${timeFormatted}.`
          }).catch(() => {});
        }
      }

      await updateDoc(doc(db, 'doseLogs', dose._id), { caregiverNotified: true }).catch(() => {});
      missedEscalated++;
    }
  }

  return { dueReminders, upcomingDoses, missedEscalated };
};

export const getNotifications = async (userId) => {
  if (!userId) return [];
  const q = query(
    collection(db, 'notificationLogs'),
    where('recipientId', '==', userId)
  );
  const snap = await getDocs(q);
  const list = [];
  snap.forEach((d) => {
    list.push({ _id: d.id, id: d.id, ...d.data() });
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
// 7. DATA DELETION REQUESTS (Privacy / GDPR)
// ==========================================

export const submitDataDeletionRequest = async ({ email, reason = '', userId = null }) => {
  const ref = doc(collection(db, 'dataDeletionRequests'));
  const request = {
    _id: ref.id,
    id: ref.id,
    userId: userId || null,
    email: (email || '').toLowerCase().trim(),
    reason: reason || 'User requested full account and health data deletion.',
    status: 'pending',
    submittedAt: new Date().toISOString()
  };
  await setDoc(ref, request);
  return request;
};
