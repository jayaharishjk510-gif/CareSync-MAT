import { Medication } from '../models/Medication.js';
import { MedicationSchedule } from '../models/MedicationSchedule.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';
import { generateDosesForPatient } from '../services/doseGenerationService.js';

export const getMedications = async (req, res, next) => {
  try {
    let targetPatientId = req.user._id;

    // If a caregiver is querying for a patient
    if (req.user.role === 'caregiver') {
      let { patientId } = req.query;

      // Auto-fallback to first accepted patient if patientId is not explicitly passed
      if (!patientId) {
        const firstRel = await CaregiverRelationship.findOne({
          caregiverId: req.user._id,
          status: 'accepted',
          patientConsentGranted: true
        });
        if (firstRel) {
          patientId = firstRel.patientId;
        } else {
          return res.status(200).json({
            success: true,
            count: 0,
            data: [],
            message: 'No linked patients with active consent found.'
          });
        }
      }

      // Verify active caregiver relationship with consent
      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId,
        status: 'accepted',
        patientConsentGranted: true
      });

      if (!relationship || !relationship.permissions.viewSchedules) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You do not have permission to view this patient’s medications.'
        });
      }

      targetPatientId = patientId;
    }

    const { activeOnly } = req.query;
    const filter = { patientId: targetPatientId };
    if (activeOnly === 'true') {
      filter.isActive = true;
    }

    const medications = await Medication.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: medications.length,
      data: medications
    });
  } catch (error) {
    next(error);
  }
};

export const getMedicationById = async (req, res, next) => {
  try {
    const medication = await Medication.findById(req.params.id);
    if (!medication) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found'
      });
    }

    // Authorization check
    if (req.user.role === 'patient') {
      if (medication.patientId.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not own this medication record.'
        });
      }
    } else if (req.user.role === 'caregiver') {
      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId: medication.patientId,
        status: 'accepted',
        patientConsentGranted: true
      });
      if (!relationship || !relationship.permissions.viewSchedules) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not have consent to view this patient’s medication.'
        });
      }
    }

    res.status(200).json({
      success: true,
      data: medication
    });
  } catch (error) {
    next(error);
  }
};

export const createMedication = async (req, res, next) => {
  try {
    const {
      name,
      dosageAmount,
      dosageUnit,
      form,
      instructions,
      startDate,
      endDate,
      prescribingDoctor,
      stock,
      schedule
    } = req.body;

    const medication = await Medication.create({
      patientId: req.user._id,
      name,
      dosageAmount,
      dosageUnit,
      form,
      instructions: instructions || '',
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      prescribingDoctor: prescribingDoctor || '',
      stock: {
        currentQuantity: stock?.currentQuantity || 0,
        quantityPerDose: stock?.quantityPerDose || 1,
        lowStockThreshold: stock?.lowStockThreshold || 5,
        lastStockUpdate: new Date()
      }
    });

    // Auto-create MedicationSchedule if provided or default to 08:00 AM once daily
    const timesOfDay =
      schedule?.timesOfDay && schedule.timesOfDay.length > 0
        ? schedule.timesOfDay
        : ['08:00'];
    const daysOfWeek = schedule?.daysOfWeek || [0, 1, 2, 3, 4, 5, 6];

    await MedicationSchedule.create({
      patientId: req.user._id,
      medicationId: medication._id,
      timesOfDay,
      daysOfWeek,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      gracePeriodMinutes: schedule?.gracePeriodMinutes || 60,
      dosageInstructions: instructions || ''
    });

    // Generate upcoming doses for today and subsequent days immediately
    await generateDosesForPatient(req.user._id);

    res.status(201).json({
      success: true,
      message: 'Medication and schedule created successfully. Doses are now active.',
      data: medication
    });
  } catch (error) {
    next(error);
  }
};

export const updateMedication = async (req, res, next) => {
  try {
    const medication = await Medication.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });

    if (!medication) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found or you are not authorized to update it.'
      });
    }

    const {
      name,
      dosageAmount,
      dosageUnit,
      form,
      instructions,
      startDate,
      endDate,
      isActive,
      prescribingDoctor,
      stock
    } = req.body;

    if (name) medication.name = name;
    if (dosageAmount !== undefined) medication.dosageAmount = dosageAmount;
    if (dosageUnit) medication.dosageUnit = dosageUnit;
    if (form) medication.form = form;
    if (instructions !== undefined) medication.instructions = instructions;
    if (startDate) medication.startDate = new Date(startDate);
    if (endDate !== undefined) medication.endDate = endDate ? new Date(endDate) : undefined;
    if (isActive !== undefined) medication.isActive = isActive;
    if (prescribingDoctor !== undefined) medication.prescribingDoctor = prescribingDoctor;

    if (stock) {
      if (stock.currentQuantity !== undefined) medication.stock.currentQuantity = stock.currentQuantity;
      if (stock.quantityPerDose !== undefined) medication.stock.quantityPerDose = stock.quantityPerDose;
      if (stock.lowStockThreshold !== undefined) medication.stock.lowStockThreshold = stock.lowStockThreshold;
      medication.stock.lastStockUpdate = new Date();
    }

    await medication.save();

    // Trigger dose regeneration if active state changed or dates changed
    generateDosesForPatient(req.user._id).catch((err) =>
      console.error('[Medication] Dose generation error on update:', err.message)
    );

    res.status(200).json({
      success: true,
      message: 'Medication updated successfully.',
      data: medication
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMedication = async (req, res, next) => {
  try {
    const medication = await Medication.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });

    if (!medication) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found or unauthorized.'
      });
    }

    // Soft delete / deactivate schedules too
    medication.isActive = false;
    await medication.save();

    await MedicationSchedule.updateMany(
      { medicationId: medication._id },
      { isActive: false }
    );

    res.status(200).json({
      success: true,
      message: 'Medication deactivated successfully.'
    });
  } catch (error) {
    next(error);
  }
};
