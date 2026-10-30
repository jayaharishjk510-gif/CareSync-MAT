import { Medication } from '../models/Medication.js';
import { MedicationSchedule } from '../models/MedicationSchedule.js';
import { DoseLog } from '../models/DoseLog.js';
import { combineDateAndTime, getDatesInRange, isDoseOverdue } from '../utils/dateUtils.js';

/**
 * Generates dose logs for a specific patient over a given date range.
 * Defaults to today through next 3 days.
 *
 * @param {string|ObjectId} patientId
 * @param {Date} startDate
 * @param {Date} endDate
 */
export const generateDosesForPatient = async (
  patientId,
  startDate = new Date(Date.now() - 24 * 60 * 60 * 1000),
  endDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
) => {
  // 1. Fetch active medications for the patient
  const activeMeds = await Medication.find({ patientId, isActive: true });
  if (!activeMeds || activeMeds.length === 0) {
    return { generated: 0, existing: 0 };
  }

  const medIds = activeMeds.map((m) => m._id);

  // 2. Fetch active schedules for these medications
  const schedules = await MedicationSchedule.find({
    patientId,
    medicationId: { $in: medIds },
    isActive: true
  });

  if (!schedules || schedules.length === 0) {
    return { generated: 0, existing: 0 };
  }

  const dates = getDatesInRange(startDate, endDate);
  const now = new Date();
  let generatedCount = 0;
  let existingCount = 0;

  for (const schedule of schedules) {
    const medStartDate = new Date(schedule.startDate);
    const medEndDate = schedule.endDate ? new Date(schedule.endDate) : null;

    for (const dateObj of dates) {
      // Check date bounds of schedule
      if (dateObj < new Date(medStartDate.setUTCHours(0, 0, 0, 0))) continue;
      if (medEndDate && dateObj > new Date(medEndDate.setUTCHours(23, 59, 59, 999))) continue;

      const dayOfWeek = dateObj.getUTCDay();
      if (!schedule.daysOfWeek.includes(dayOfWeek)) continue;

      const yyyy = dateObj.getUTCFullYear();
      const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getUTCDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      for (const timeStr of schedule.timesOfDay) {
        const scheduledTime = combineDateAndTime(dateStr, timeStr);

        // Determine initial status based on current time and grace period
        let initialStatus = 'upcoming';
        const graceMinutes = schedule.gracePeriodMinutes || 60;
        const overdue = isDoseOverdue(scheduledTime, graceMinutes, now);

        if (overdue) {
          initialStatus = 'missed';
        } else if (now >= scheduledTime) {
          initialStatus = 'pending';
        } else {
          initialStatus = 'upcoming';
        }

        try {
          // Idempotent insertion using findOneAndUpdate with upsert
          // Does NOT overwrite status if already confirmed as 'taken'
          const existingDose = await DoseLog.findOne({
            patientId,
            medicationId: schedule.medicationId,
            scheduledTime
          });

          if (!existingDose) {
            await DoseLog.create({
              patientId,
              medicationId: schedule.medicationId,
              scheduleId: schedule._id,
              scheduledTime,
              status: initialStatus
            });
            generatedCount++;
          } else {
            existingCount++;
            // If dose was upcoming and is now past due, update status unless already taken
            if (existingDose.status === 'upcoming' && now >= scheduledTime) {
              existingDose.status = overdue ? 'missed' : 'pending';
              await existingDose.save();
            } else if (existingDose.status === 'pending' && overdue) {
              existingDose.status = 'missed';
              await existingDose.save();
            }
          }
        } catch (err) {
          // Duplicate key collision (handled gracefully)
          if (err.code === 11000) {
            existingCount++;
          } else {
            console.error('[DoseGeneration] Error creating dose log:', err.message);
          }
        }
      }
    }
  }

  return { generated: generatedCount, existing: existingCount };
};

/**
 * Runs generation across all active patients.
 */
export const generateDosesForAllActivePatients = async () => {
  const activeSchedules = await MedicationSchedule.find({ isActive: true }).distinct('patientId');
  let totalGenerated = 0;
  for (const patientId of activeSchedules) {
    const res = await generateDosesForPatient(patientId);
    totalGenerated += res.generated;
  }
  return totalGenerated;
};
