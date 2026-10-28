import mongoose from 'mongoose';

const medicationSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: [120, 'Medicine name cannot exceed 120 characters']
    },
    dosageAmount: {
      type: Number,
      required: [true, 'Dosage amount is required'],
      min: [0.01, 'Dosage amount must be greater than 0']
    },
    dosageUnit: {
      type: String,
      required: [true, 'Dosage unit is required'],
      trim: true,
      enum: ['mg', 'g', 'ml', 'mcg', 'drops', 'pills', 'tablets', 'capsules', 'puffs', 'units', 'other'],
      default: 'mg'
    },
    form: {
      type: String,
      required: [true, 'Medicine form is required'],
      enum: ['tablet', 'capsule', 'syrup', 'injection', 'drops', 'inhaler', 'patch', 'cream', 'other'],
      default: 'tablet'
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: [300, 'Instructions cannot exceed 300 characters'],
      default: ''
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      default: Date.now
    },
    endDate: {
      type: Date
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    prescribingDoctor: {
      type: String,
      trim: true,
      default: ''
    },
    stock: {
      currentQuantity: {
        type: Number,
        default: 0,
        min: [0, 'Quantity cannot be negative']
      },
      quantityPerDose: {
        type: Number,
        default: 1,
        min: [0.01, 'Quantity per dose must be positive']
      },
      lowStockThreshold: {
        type: Number,
        default: 5,
        min: [0, 'Low stock threshold cannot be negative']
      },
      lastStockUpdate: {
        type: Date,
        default: Date.now
      }
    }
  },
  {
    timestamps: true
  }
);

medicationSchema.index({ patientId: 1, isActive: 1 });
medicationSchema.index({ patientId: 1, name: 1 });

export const Medication = mongoose.model('Medication', medicationSchema);
