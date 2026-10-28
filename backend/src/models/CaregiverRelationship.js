import mongoose from 'mongoose';

const caregiverRelationshipSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    caregiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    invitedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'revoked'],
      default: 'pending',
      index: true
    },
    permissions: {
      viewSchedules: {
        type: Boolean,
        default: true
      },
      viewAdherence: {
        type: Boolean,
        default: true
      },
      receiveMissedDoseAlerts: {
        type: Boolean,
        default: true
      },
      receiveLowStockAlerts: {
        type: Boolean,
        default: true
      }
    },
    patientConsentGranted: {
      type: Boolean,
      default: true
    },
    invitedAt: {
      type: Date,
      default: Date.now
    },
    acceptedAt: {
      type: Date
    },
    revokedAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate invitation for the same patient and invited email
caregiverRelationshipSchema.index({ patientId: 1, invitedEmail: 1 }, { unique: true });
caregiverRelationshipSchema.index({ caregiverId: 1, status: 1 });

export const CaregiverRelationship = mongoose.model('CaregiverRelationship', caregiverRelationshipSchema);
