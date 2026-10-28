import mongoose from 'mongoose';

const refillHistorySchema = new mongoose.Schema(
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
    quantityAdded: {
      type: Number,
      required: true,
      min: [1, 'Quantity added must be at least 1']
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: [0, 'Previous quantity cannot be negative']
    },
    newQuantity: {
      type: Number,
      required: true,
      min: [0, 'New quantity cannot be negative']
    },
    refillDate: {
      type: Date,
      default: Date.now
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: ''
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

refillHistorySchema.index({ medicationId: 1, refillDate: -1 });
refillHistorySchema.index({ patientId: 1, refillDate: -1 });

export const RefillHistory = mongoose.model('RefillHistory', refillHistorySchema);
