import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Medication } from '../src/models/Medication.js';
import { MedicationSchedule } from '../src/models/MedicationSchedule.js';
import { DoseLog } from '../src/models/DoseLog.js';
import { CaregiverRelationship } from '../src/models/CaregiverRelationship.js';
import { NotificationLog } from '../src/models/NotificationLog.js';
import { RefillHistory } from '../src/models/RefillHistory.js';
import { generateDosesForPatient } from '../src/services/doseGenerationService.js';

export const seedDatabase = async (auto = false) => {
  console.log('=====================================================');
  console.log('🌿 [SEED] CareSync Demo Seed Script');
  console.log('⚠️  Notice: Synthetic demo data for demonstration purposes only.');
  console.log('=====================================================');

  try {
    if (!auto) {
      await connectDB();
    }

    console.log('[SEED] Clearing existing synthetic records...');
    await Promise.all([
      User.deleteMany({ email: { $in: ['demo.patient@caresync.com', 'demo.caregiver@caresync.com'] } }),
      Medication.deleteMany({}),
      MedicationSchedule.deleteMany({}),
      DoseLog.deleteMany({}),
      CaregiverRelationship.deleteMany({}),
      NotificationLog.deleteMany({}),
      RefillHistory.deleteMany({})
    ]);

    // 1. Create Patient
    console.log('[SEED] Creating Demo Patient...');
    const patient = await User.create({
      name: 'John Doe (Demo Patient)',
      email: 'demo.patient@caresync.com',
      password: 'Password123!',
      role: 'patient',
      phone: '+15551234567',
      timeZone: 'America/New_York',
      dateOfBirth: new Date('1978-05-15')
    });

    // 2. Create Caregiver
    console.log('[SEED] Creating Demo Caregiver...');
    const caregiver = await User.create({
      name: 'Sarah Doe (Demo Caregiver)',
      email: 'demo.caregiver@caresync.com',
      password: 'Password123!',
      role: 'caregiver',
      phone: '+15559876543',
      timeZone: 'America/New_York'
    });

    // 3. Establish active accepted Caregiver Relationship with full consent
    console.log('[SEED] Linking Patient and Caregiver...');
    await CaregiverRelationship.create({
      patientId: patient._id,
      caregiverId: caregiver._id,
      invitedEmail: caregiver.email,
      status: 'accepted',
      patientConsentGranted: true,
      permissions: {
        viewSchedules: true,
        viewAdherence: true,
        receiveMissedDoseAlerts: true,
        receiveLowStockAlerts: true
      },
      acceptedAt: new Date()
    });

    // 4. Create Medications
    console.log('[SEED] Creating Synthetic Medications...');
    const med1 = await Medication.create({
      patientId: patient._id,
      name: 'Metformin',
      dosageAmount: 500,
      dosageUnit: 'mg',
      form: 'tablet',
      instructions: 'Take with morning and evening meals.',
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      prescribingDoctor: 'Dr. Evelyn Reed (Endocrinology)',
      stock: {
        currentQuantity: 28,
        quantityPerDose: 1,
        lowStockThreshold: 10,
        lastStockUpdate: new Date()
      }
    });

    const med2 = await Medication.create({
      patientId: patient._id,
      name: 'Lisinopril',
      dosageAmount: 10,
      dosageUnit: 'mg',
      form: 'tablet',
      instructions: 'Take once daily every morning with water.',
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      prescribingDoctor: 'Dr. Robert Vance (Cardiology)',
      stock: {
        currentQuantity: 14,
        quantityPerDose: 1,
        lowStockThreshold: 7,
        lastStockUpdate: new Date()
      }
    });

    const med3 = await Medication.create({
      patientId: patient._id,
      name: 'Atorvastatin',
      dosageAmount: 20,
      dosageUnit: 'mg',
      form: 'capsule',
      instructions: 'Take at bedtime.',
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      prescribingDoctor: 'Dr. Robert Vance (Cardiology)',
      stock: {
        currentQuantity: 3, // LOW STOCK TRIGGER!
        quantityPerDose: 1,
        lowStockThreshold: 5,
        lastStockUpdate: new Date()
      }
    });

    // 5. Create Schedules
    console.log('[SEED] Creating Schedules...');
    const sched1 = await MedicationSchedule.create({
      patientId: patient._id,
      medicationId: med1._id,
      timesOfDay: ['08:00', '19:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      gracePeriodMinutes: 60,
      dosageInstructions: '1 tablet twice a day with meals'
    });

    const sched2 = await MedicationSchedule.create({
      patientId: patient._id,
      medicationId: med2._id,
      timesOfDay: ['08:30'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      gracePeriodMinutes: 60,
      dosageInstructions: '1 tablet in the morning'
    });

    const sched3 = await MedicationSchedule.create({
      patientId: patient._id,
      medicationId: med3._id,
      timesOfDay: ['21:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      gracePeriodMinutes: 90,
      dosageInstructions: '1 capsule at bedtime'
    });

    // 6. Generate Past Doses for Adherence History (past 7 days)
    console.log('[SEED] Generating 7-day historical doses...');
    const now = new Date();
    for (let dayOffset = 7; dayOffset >= 1; dayOffset--) {
      const pastDay = new Date(now);
      pastDay.setUTCDate(pastDay.getUTCDate() - dayOffset);
      const yyyy = pastDay.getUTCFullYear();
      const mm = String(pastDay.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(pastDay.getUTCDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      // Morning Metformin
      const d1 = new Date(`${dateStr}T08:00:00Z`);
      await DoseLog.create({
        patientId: patient._id,
        medicationId: med1._id,
        scheduleId: sched1._id,
        scheduledTime: d1,
        status: 'taken',
        takenAt: new Date(d1.getTime() + 15 * 60 * 1000),
        confirmedBy: patient._id,
        stockDeducted: true
      });

      // Lisinopril
      const d2 = new Date(`${dateStr}T08:30:00Z`);
      const isLisinoprilMissed = dayOffset === 2; // Simulate one missed dose 2 days ago
      await DoseLog.create({
        patientId: patient._id,
        medicationId: med2._id,
        scheduleId: sched2._id,
        scheduledTime: d2,
        status: isLisinoprilMissed ? 'missed' : 'taken',
        takenAt: isLisinoprilMissed ? null : new Date(d2.getTime() + 10 * 60 * 1000),
        confirmedBy: isLisinoprilMissed ? null : patient._id,
        stockDeducted: !isLisinoprilMissed,
        caregiverNotified: isLisinoprilMissed
      });

      // Evening Metformin
      const d3 = new Date(`${dateStr}T19:00:00Z`);
      await DoseLog.create({
        patientId: patient._id,
        medicationId: med1._id,
        scheduleId: sched1._id,
        scheduledTime: d3,
        status: 'taken',
        takenAt: new Date(d3.getTime() + 20 * 60 * 1000),
        confirmedBy: patient._id,
        stockDeducted: true
      });

      // Bedtime Atorvastatin
      const d4 = new Date(`${dateStr}T21:00:00Z`);
      await DoseLog.create({
        patientId: patient._id,
        medicationId: med3._id,
        scheduleId: sched3._id,
        scheduledTime: d4,
        status: 'taken',
        takenAt: new Date(d4.getTime() + 5 * 60 * 1000),
        confirmedBy: patient._id,
        stockDeducted: true
      });
    }

    // 7. Generate Today & Upcoming Doses
    console.log('[SEED] Generating today and future doses...');
    await generateDosesForPatient(patient._id, new Date(), new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));

    // 8. Add Refill History Record
    console.log('[SEED] Creating Refill Logs...');
    await RefillHistory.create({
      medicationId: med1._id,
      patientId: patient._id,
      quantityAdded: 30,
      previousQuantity: 0,
      newQuantity: 30,
      refillDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      notes: 'Monthly pharmacy pickup from CVS',
      recordedBy: patient._id
    });

    // 9. Add Sample Notifications
    console.log('[SEED] Creating Sample Notifications...');
    await NotificationLog.create({
      recipientId: caregiver._id,
      patientId: patient._id,
      type: 'missed_dose',
      channel: 'in_app',
      status: 'delivered',
      message: `CareSync Alert: Your linked family member ${patient.name} had an unconfirmed scheduled dose for Lisinopril.`,
      sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
    });

    await NotificationLog.create({
      recipientId: patient._id,
      patientId: patient._id,
      medicationId: med3._id,
      type: 'low_stock',
      channel: 'in_app',
      status: 'delivered',
      message: `CareSync Stock Alert: Your supply for Atorvastatin is running low (3 remaining, threshold: 5). Please refill soon.`,
      sentAt: new Date(Date.now() - 4 * 60 * 60 * 1000)
    });

    console.log('=====================================================');
    console.log('✅ [SEED] Database successfully seeded with demo data!');
    console.log('Demo Credentials:');
    console.log('  Patient:   demo.patient@caresync.com   / Password123!');
    console.log('  Caregiver: demo.caregiver@caresync.com / Password123!');
    console.log('=====================================================');

    if (!auto) {
      await disconnectDB();
      process.exit(0);
    }
  } catch (error) {
    console.error('❌ [SEED] Error during seeding:', error);
    if (!auto) {
      await disconnectDB();
      process.exit(1);
    }
  }
};

// Check if run directly
if (process.argv[1]?.endsWith('seed.js')) {
  seedDatabase(false);
}
