import mongoose from 'mongoose';

const notificationLogSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    doseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DoseLog',
      index: true
    },
    medicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medication'
    },
    type: {
      type: String,
      enum: ['reminder', 'missed_dose', 'low_stock', 'invitation'],
      required: true,
      index: true
    },
    channel: {
      type: String,
      enum: ['email', 'sms', 'in_app'],
      required: true
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'failed', 'simulated'],
      default: 'sent',
      index: true
    },
    message: {
      type: String,
      required: true
    },
    errorDetails: {
      type: String,
      default: null
    },
    read: {
      type: Boolean,
      default: false
    },
    sentAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Compound sparse index for deduplication: doseId + recipientId + type + channel
notificationLogSchema.index(
  { doseId: 1, recipientId: 1, type: 1, channel: 1 },
  { unique: true, sparse: true }
);

notificationLogSchema.index({ recipientId: 1, sentAt: -1 });

export const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);
