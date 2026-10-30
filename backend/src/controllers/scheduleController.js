import { MedicationSchedule } from '../models/MedicationSchedule.js';
import { Medication } from '../models/Medication.js';
import { generateDosesForPatient } from '../services/doseGenerationService.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';

export const getSchedules = async (req, res, next) => {
  try {
    let targetPatientId = req.user._id;

    if (req.user.role === 'caregiver') {
      let { patientId } = req.query;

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
            message: 'No linked patients found.'
          });
        }
      }

      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId,
        status: 'accepted',
        patientConsentGranted: true
      });

      if (!relationship || !relationship.permissions.viewSchedules) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not have consent to view schedules.'
        });
      }
      targetPatientId = patientId;
    }

    const filter = { patientId: targetPatientId };
    if (req.query.medicationId) {
      filter.medicationId = req.query.medicationId;
    }
    if (req.query.activeOnly === 'true') {
      filter.isActive = true;
    }

    const schedules = await MedicationSchedule.find(filter)
      .populate('medicationId', 'name dosageAmount dosageUnit form')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: schedules.length,
      data: schedules
    });
  } catch (error) {
    next(error);
  }
};

export const createSchedule = async (req, res, next) => {
  try {
    const {
      medicationId,
      timesOfDay,
      daysOfWeek,
      startDate,
      endDate,
      gracePeriodMinutes,
      dosageInstructions
    } = req.body;

    // Verify medication belongs to user
    const medication = await Medication.findOne({
      _id: medicationId,
      patientId: req.user._id
    });

    if (!medication) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found or not owned by you.'
      });
    }

    const schedule = await MedicationSchedule.create({
      patientId: req.user._id,
      medicationId,
      timesOfDay,
      daysOfWeek: daysOfWeek || [0, 1, 2, 3, 4, 5, 6],
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      gracePeriodMinutes: gracePeriodMinutes || 60,
      dosageInstructions: dosageInstructions || ''
    });

    // Generate doses immediately for this patient
    await generateDosesForPatient(req.user._id);

    res.status(201).json({
      success: true,
      message: 'Schedule created and upcoming doses generated.',
      data: schedule
    });
  } catch (error) {
    next(error);
  }
};

export const updateSchedule = async (req, res, next) => {
  try {
    const schedule = await MedicationSchedule.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found or unauthorized.'
      });
    }

    const {
      timesOfDay,
      daysOfWeek,
      startDate,
      endDate,
      gracePeriodMinutes,
      dosageInstructions,
      isActive
    } = req.body;

    if (timesOfDay) schedule.timesOfDay = timesOfDay;
    if (daysOfWeek) schedule.daysOfWeek = daysOfWeek;
    if (startDate) schedule.startDate = new Date(startDate);
    if (endDate !== undefined) schedule.endDate = endDate ? new Date(endDate) : undefined;
    if (gracePeriodMinutes !== undefined) schedule.gracePeriodMinutes = gracePeriodMinutes;
    if (dosageInstructions !== undefined) schedule.dosageInstructions = dosageInstructions;
    if (isActive !== undefined) schedule.isActive = isActive;

    await schedule.save();

    // Regenerate upcoming doses
    await generateDosesForPatient(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Schedule updated successfully.',
      data: schedule
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSchedule = async (req, res, next) => {
  try {
    const schedule = await MedicationSchedule.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found or unauthorized.'
      });
    }

    schedule.isActive = false;
    await schedule.save();

    res.status(200).json({
      success: true,
      message: 'Schedule deactivated successfully.'
    });
  } catch (error) {
    next(error);
  }
};
