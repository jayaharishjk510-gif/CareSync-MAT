import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    role: z.enum(['patient', 'caregiver']).default('patient'),
    phone: z.string().optional(),
    dateOfBirth: z.string().optional(),
    timeZone: z.string().default('UTC')
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required')
  })
});

export const medicationSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Medication name is required').max(120),
    dosageAmount: z.number().positive('Dosage amount must be positive'),
    dosageUnit: z.string().min(1, 'Dosage unit is required'),
    form: z.enum(['tablet', 'capsule', 'syrup', 'injection', 'drops', 'inhaler', 'patch', 'cream', 'other']),
    instructions: z.string().max(300).optional(),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional().nullable(),
    prescribingDoctor: z.string().optional(),
    stock: z.object({
      currentQuantity: z.number().nonnegative().default(0),
      quantityPerDose: z.number().positive().default(1),
      lowStockThreshold: z.number().nonnegative().default(5)
    }).optional()
  })
});

export const scheduleSchema = z.object({
  body: z.object({
    medicationId: z.string().min(1, 'Medication ID is required'),
    timesOfDay: z.array(z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Times must be in HH:mm 24-hour format')).min(1, 'At least one dose time required'),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'At least one day required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional().nullable(),
    gracePeriodMinutes: z.number().int().min(5).max(1440).default(60),
    dosageInstructions: z.string().optional()
  })
});

export const refillSchema = z.object({
  body: z.object({
    medicationId: z.string().min(1, 'Medication ID is required'),
    quantityAdded: z.number().int().positive('Quantity added must be at least 1'),
    notes: z.string().max(300).optional()
  })
});

export const inviteCaregiverSchema = z.object({
  body: z.object({
    email: z.string().email('Please enter a valid email address')
  })
});

export const updateConsentSchema = z.object({
  body: z.object({
    patientConsentGranted: z.boolean().optional(),
    permissions: z.object({
      viewSchedules: z.boolean().optional(),
      viewAdherence: z.boolean().optional(),
      receiveMissedDoseAlerts: z.boolean().optional(),
      receiveLowStockAlerts: z.boolean().optional()
    }).optional()
  })
});
