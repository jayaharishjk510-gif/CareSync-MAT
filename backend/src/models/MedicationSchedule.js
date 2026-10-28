import mongoose from 'mongoose';

const medicationScheduleSchema = new mongoose.Schema(
  {
    medicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medication',
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    // Array of times in "HH:mm" format (24h)
    timesOfDay: {
      type: [String],
      required: true,
      validate: {
        validator: function (times) {
          return (
            Array.isArray(times) &&
            times.length > 0 &&
            times.every((t) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(t))
          );
        },
        message: 'timesOfDay must contain valid HH:mm time strings.'
      }
    },
    // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    daysOfWeek: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6],
      validate: {
        validator: function (days) {
          return (
            Array.isArray(days) &&
            days.length > 0 &&
            days.every((d) => d >= 0 && d <= 6)
          );
        },
        message: 'daysOfWeek must be an array of numbers between 0 and 6.'
      }
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    endDate: {
      type: Date
    },
    gracePeriodMinutes: {
      type: Number,
      default: 60,
      min: [5, 'Grace period must be at least 5 minutes'],
      max: [1440, 'Grace period cannot exceed 24 hours']
    },
    dosageInstructions: {
      type: String,
      trim: true,
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

medicationScheduleSchema.index({ patientId: 1, isActive: 1 });
medicationScheduleSchema.index({ medicationId: 1, isActive: 1 });

export const MedicationSchedule = mongoose.model('MedicationSchedule', medicationScheduleSchema);
