import nodemailer from 'nodemailer';
import twilio from 'twilio';
import { config } from '../config/env.js';
import { NotificationLog } from '../models/NotificationLog.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';
import { User } from '../models/User.js';
import { Medication } from '../models/Medication.js';

// Setup Nodemailer transporter if configured
let mailTransporter = null;
if (config.isEmailConfigured) {
  mailTransporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass
    }
  });
}

// Setup Twilio client if configured
let twilioClient = null;
if (config.isTwilioConfigured) {
  try {
    twilioClient = twilio(config.twilioAccountSid, config.twilioAuthToken);
  } catch (twErr) {
    console.warn('[NotificationService] Twilio init failed:', twErr.message);
  }
}

/**
 * Dispatch an individual message across configured channels & record in NotificationLog
 */
export const dispatchNotification = async ({
  recipientId,
  patientId,
  doseId = null,
  medicationId = null,
  type,
  channel = 'in_app',
  message,
  recipientEmail = null,
  recipientPhone = null
}) => {
  // 1. Deduplication check for dose-related notifications
  if (doseId) {
    const existing = await NotificationLog.findOne({
      doseId,
      recipientId,
      type,
      channel
    });
    if (existing) {
      console.log(`[NotificationService] Deduplication: Notification already sent to ${recipientId} for dose ${doseId} (${type} - ${channel}). Skipping.`);
      return { skipped: true, log: existing };
    }
  }

  let status = 'sent';
  let errorDetails = null;

  // 2. Dispatch via Email if requested
  if (channel === 'email') {
    if (mailTransporter && recipientEmail) {
      try {
        await mailTransporter.sendMail({
          from: config.emailFrom,
          to: recipientEmail,
          subject: `CareSync Notification: ${type.replace('_', ' ').toUpperCase()}`,
          text: message,
          html: `<div style="font-family:sans-serif;padding:20px;color:#333;border:1px solid #e2e8f0;border-radius:8px;">
            <h2 style="color:#0d9488;margin-top:0;">CareSync Health Alert</h2>
            <p style="font-size:16px;line-height:1.5;">${message}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
            <small style="color:#64748b;">CareSync Medication & Adherence Tracker. This is an automated notification.</small>
          </div>`
        });
        status = 'delivered';
      } catch (err) {
        status = 'failed';
        errorDetails = `Email failed: ${err.message}`;
        console.error('[NotificationService] Email dispatch failed:', err.message);
      }
    } else {
      // SMTP not configured - simulate delivery safely in dev
      status = 'simulated';
      console.log(`[NotificationService: Dev Simulation] Email to ${recipientEmail || recipientId}: "${message}"`);
    }
  }

  // 3. Dispatch via SMS if requested
  if (channel === 'sms') {
    if (twilioClient && recipientPhone) {
      try {
        await twilioClient.messages.create({
          body: message,
          from: config.twilioPhoneNumber,
          to: recipientPhone
        });
        status = 'delivered';
      } catch (err) {
        status = 'failed';
        errorDetails = `SMS failed: ${err.message}`;
        console.error('[NotificationService] Twilio SMS dispatch failed:', err.message);
      }
    } else {
      status = 'simulated';
      console.log(`[NotificationService: Dev Simulation] SMS to ${recipientPhone || recipientId}: "${message}"`);
    }
  }

  // 4. Record in NotificationLog
  const notificationRecord = await NotificationLog.create({
    recipientId,
    patientId,
    doseId,
    medicationId,
    type,
    channel,
    status,
    message,
    errorDetails
  });

  return { skipped: false, log: notificationRecord };
};

/**
 * Workflow for notifying authorized caregivers when a dose becomes overdue / missed
 */
export const notifyCaregiversForMissedDose = async (dose) => {
  if (!dose || dose.status !== 'missed') {
    return { success: false, reason: 'Dose is not marked as missed.' };
  }

  // 1. Fetch patient details
  const patient = await User.findById(dose.patientId);
  if (!patient) return { success: false, reason: 'Patient not found.' };

  // 2. Fetch medication details
  const medication = await Medication.findById(dose.medicationId);
  const medName = medication ? medication.name : 'prescribed medication';

  // 3. Query active caregiver relationships where patient granted consent
  const relationships = await CaregiverRelationship.find({
    patientId: dose.patientId,
    status: 'accepted',
    patientConsentGranted: true,
    'permissions.receiveMissedDoseAlerts': true
  }).populate('caregiverId');

  if (!relationships || relationships.length === 0) {
    return { success: true, notifiedCount: 0, reason: 'No caregivers with active consent.' };
  }

  let notifiedCount = 0;
  const scheduledTimeStr = new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const alertMessage = `CareSync Alert: Your linked family member ${patient.name} has an unconfirmed scheduled dose of ${medName} scheduled for ${scheduledTimeStr}. Please check in to ensure adherence.`;

  for (const rel of relationships) {
    const caregiver = rel.caregiverId;
    if (!caregiver) continue;

    // Check if caregiver already received this notification (deduplication)
    const alreadyNotified = await NotificationLog.findOne({
      doseId: dose._id,
      recipientId: caregiver._id,
      type: 'missed_dose'
    });

    if (alreadyNotified) {
      continue;
    }

    // Always create an in-app notification
    await dispatchNotification({
      recipientId: caregiver._id,
      patientId: patient._id,
      doseId: dose._id,
      medicationId: dose.medicationId,
      type: 'missed_dose',
      channel: 'in_app',
      message: alertMessage
    });

    // Also send email if email configured or in simulated mode
    if (caregiver.email) {
      await dispatchNotification({
        recipientId: caregiver._id,
        patientId: patient._id,
        doseId: dose._id,
        medicationId: dose.medicationId,
        type: 'missed_dose',
        channel: 'email',
        message: alertMessage,
        recipientEmail: caregiver.email
      });
    }

    // Also send SMS if phone configured
    if (caregiver.phone && config.isTwilioConfigured) {
      await dispatchNotification({
        recipientId: caregiver._id,
        patientId: patient._id,
        doseId: dose._id,
        medicationId: dose.medicationId,
        type: 'missed_dose',
        channel: 'sms',
        message: alertMessage,
        recipientPhone: caregiver.phone
      });
    }

    notifiedCount++;
  }

  // Update dose log that caregiver was notified
  dose.caregiverNotified = true;
  dose.caregiverNotifiedAt = new Date();
  await dose.save();

  return { success: true, notifiedCount };
};

/**
 * Low stock notification
 */
export const checkAndNotifyLowStock = async (medication) => {
  if (!medication || medication.stock.currentQuantity > medication.stock.lowStockThreshold) {
    return;
  }

  const patient = await User.findById(medication.patientId);
  if (!patient) return;

  const message = `CareSync Stock Alert: Your supply for ${medication.name} is running low (${medication.stock.currentQuantity} remaining, threshold: ${medication.stock.lowStockThreshold}). Please refill soon.`;

  // Check if patient already received low stock notification within the last 24 hours
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentAlert = await NotificationLog.findOne({
    patientId: patient._id,
    medicationId: medication._id,
    type: 'low_stock',
    sentAt: { $gte: oneDayAgo }
  });

  if (recentAlert) return;

  // Notify patient
  await dispatchNotification({
    recipientId: patient._id,
    patientId: patient._id,
    medicationId: medication._id,
    type: 'low_stock',
    channel: 'in_app',
    message
  });

  // Notify caregivers who have receiveLowStockAlerts permission
  const relationships = await CaregiverRelationship.find({
    patientId: patient._id,
    status: 'accepted',
    patientConsentGranted: true,
    'permissions.receiveLowStockAlerts': true
  }).populate('caregiverId');

  for (const rel of relationships) {
    if (rel.caregiverId) {
      await dispatchNotification({
        recipientId: rel.caregiverId._id,
        patientId: patient._id,
        medicationId: medication._id,
        type: 'low_stock',
        channel: 'in_app',
        message: `CareSync Alert: ${patient.name}'s medicine ${medication.name} is running low (${medication.stock.currentQuantity} remaining).`
      });
    }
  }
};
