import cron from 'node-cron';
import { DoseLog } from '../models/DoseLog.js';
import { MedicationSchedule } from '../models/MedicationSchedule.js';
import { Medication } from '../models/Medication.js';
import { generateDosesForAllActivePatients } from './doseGenerationService.js';
import { notifyCaregiversForMissedDose, checkAndNotifyLowStock } from './notificationService.js';
import { isDoseOverdue } from '../utils/dateUtils.js';

let isRunning = false;

export const initScheduler = () => {
  console.log('[Scheduler] Initializing cron jobs for dose reminders and adherence checks...');

  // Run every minute: checks upcoming -> pending, pending -> missed, and notifies caregivers
  cron.schedule('* * * * *', async () => {
    if (isRunning) return; // Prevent overlapping runs
    isRunning = true;

    try {
      const now = new Date();

      // 1. Update upcoming doses to pending if their scheduled time has arrived
      const dueDoses = await DoseLog.find({
        status: 'upcoming',
        scheduledTime: { $lte: now }
      });

      for (const dose of dueDoses) {
        // Fetch schedule to check grace period
        const schedule = await MedicationSchedule.findById(dose.scheduleId);
        const grace = schedule ? schedule.gracePeriodMinutes : 60;

        if (isDoseOverdue(dose.scheduledTime, grace, now)) {
          dose.status = 'missed';
        } else {
          dose.status = 'pending';
        }
        await dose.save();
      }

      // 2. Update pending doses to missed if past grace period
      const pendingDoses = await DoseLog.find({
        status: 'pending'
      }).populate('scheduleId');

      for (const dose of pendingDoses) {
        const grace = dose.scheduleId ? dose.scheduleId.gracePeriodMinutes : 60;
        if (isDoseOverdue(dose.scheduledTime, grace, now)) {
          dose.status = 'missed';
          await dose.save();
        }
      }

      // 3. Process caregiver notifications for newly missed doses
      const unnotifiedMissedDoses = await DoseLog.find({
        status: 'missed',
        caregiverNotified: false
      });

      for (const dose of unnotifiedMissedDoses) {
        await notifyCaregiversForMissedDose(dose);
      }
    } catch (err) {
      console.error('[Scheduler] Error in minute adherence job:', err.message);
    } finally {
      isRunning = false;
    }
  });

  // Run every hour: generate doses for today/tomorrow & check low stock
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('[Scheduler] Running hourly dose generation and low-stock check...');
      await generateDosesForAllActivePatients();

      // Low stock check
      const lowStockMeds = await Medication.find({
        isActive: true,
        $expr: { $lte: ['$stock.currentQuantity', '$stock.lowStockThreshold'] }
      });

      for (const med of lowStockMeds) {
        await checkAndNotifyLowStock(med);
      }
    } catch (err) {
      console.error('[Scheduler] Error in hourly maintenance job:', err.message);
    }
  });

  console.log('[Scheduler] Cron jobs started successfully.');
};
