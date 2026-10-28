import mongoose from 'mongoose';

const doseLogSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    medicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medication',
      required: true,
      index: true
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationSchedule',
      required: true,
      index: true
    },
    scheduledTime: {
      type: Date,
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ['upcoming', 'pending', 'taken', 'missed'],
      default: 'upcoming',
      index: true
    },
    takenAt: {
      type: Date
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    stockDeducted: {
      type: Boolean,
      default: false
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: ''
    },
    caregiverNotified: {
      type: Boolean,
      default: false
    },
    caregiverNotifiedAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Compound unique index to prevent duplicate dose generation for the exact same patient, med, and scheduled timestamp
doseLogSchema.index({ patientId: 1, medicationId: 1, scheduledTime: 1 }, { unique: true });
doseLogSchema.index({ patientId: 1, status: 1, scheduledTime: 1 });

export const DoseLog = mongoose.model('DoseLog', doseLogSchema);
