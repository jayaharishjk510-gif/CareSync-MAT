import { DoseLog } from '../models/DoseLog.js';
import { Medication } from '../models/Medication.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';
import { generateDosesForPatient } from '../services/doseGenerationService.js';
import { checkAndNotifyLowStock } from '../services/notificationService.js';
import { formatDateToUTCString } from '../utils/dateUtils.js';

export const getTodayDoses = async (req, res, next) => {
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
            data: {
              doses: [],
              summary: {
                total: 0,
                taken: 0,
                pending: 0,
                missed: 0,
                upcoming: 0,
                completionPercentage: 100
              }
            }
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
          message: 'Forbidden: You do not have consent to view this patient’s doses.'
        });
      }
      targetPatientId = patientId;
    }

    // Auto-generate doses for today if not already generated
    await generateDosesForPatient(targetPatientId);

    // Compute start and end of target day (supports ?date=YYYY-MM-DD from client)
    const targetDateStr = req.query.date || formatDateToUTCString(new Date());
    const [targetY, targetM, targetD] = targetDateStr.split('-').map(Number);
    const startOfToday = new Date(Date.UTC(targetY, targetM - 1, targetD, 0, 0, 0, 0));
    const endOfToday = new Date(Date.UTC(targetY, targetM - 1, targetD, 23, 59, 59, 999));

    const doses = await DoseLog.find({
      patientId: targetPatientId,
      scheduledTime: { $gte: startOfToday, $lte: endOfToday }
    })
      .populate('medicationId')
      .populate('scheduleId')
      .sort({ scheduledTime: 1 });

    const totalDoses = doses.length;
    const takenDoses = doses.filter((d) => d.status === 'taken').length;
    const pendingDoses = doses.filter((d) => d.status === 'pending').length;
    const missedDoses = doses.filter((d) => d.status === 'missed').length;
    const upcomingDoses = doses.filter((d) => d.status === 'upcoming').length;

    const completionRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 100;

    res.status(200).json({
      success: true,
      data: {
        doses,
        summary: {
          total: totalDoses,
          taken: takenDoses,
          pending: pendingDoses,
          missed: missedDoses,
          upcoming: upcomingDoses,
          completionPercentage: completionRate
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getDoseHistory = async (req, res, next) => {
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
            data: {
              doses: [],
              pagination: { total: 0, page: 1, limit: 20, totalPages: 0 }
            }
          });
        }
      }

      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId,
        status: 'accepted',
        patientConsentGranted: true
      });

      if (!relationship || !relationship.permissions.viewAdherence) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not have consent to view adherence history.'
        });
      }
      targetPatientId = patientId;
    }

    const {
      page = 1,
      limit = 20,
      status,
      startDate,
      endDate,
      medicationId
    } = req.query;

    const query = { patientId: targetPatientId };

    if (status) {
      query.status = status;
    }
    if (medicationId) {
      query.medicationId = medicationId;
    }
    if (startDate || endDate) {
      query.scheduledTime = {};
      if (startDate) query.scheduledTime.$gte = new Date(startDate);
      if (endDate) query.scheduledTime.$lte = new Date(endDate);
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [doses, totalCount] = await Promise.all([
      DoseLog.find(query)
        .populate('medicationId', 'name dosageAmount dosageUnit form instructions stock')
        .populate('confirmedBy', 'name role')
        .sort({ scheduledTime: -1 })
        .skip(skip)
        .limit(limitNum),
      DoseLog.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        doses,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(totalCount / limitNum)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const markDoseAsTaken = async (req, res, next) => {
  try {
    const dose = await DoseLog.findById(req.params.id);
    if (!dose) {
      return res.status(404).json({
        success: false,
        message: 'Dose record not found.'
      });
    }

    // Verify ownership
    if (req.user.role === 'patient') {
      if (dose.patientId.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not own this dose.'
        });
      }
    } else {
      // Caregiver marking dose
      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId: dose.patientId,
        status: 'accepted',
        patientConsentGranted: true
      });
      if (!relationship) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You are not authorized to confirm doses for this patient.'
        });
      }
    }

    // Idempotency: if already marked taken, return existing state without duplicate stock deduction
    if (dose.status === 'taken') {
      return res.status(200).json({
        success: true,
        message: 'Dose already confirmed as taken.',
        data: dose
      });
    }

    const { notes } = req.body;
    dose.status = 'taken';
    dose.takenAt = new Date();
    dose.confirmedBy = req.user._id;
    if (notes) dose.notes = notes;

    // Deduct stock if not previously deducted for this dose
    if (!dose.stockDeducted) {
      const medication = await Medication.findById(dose.medicationId);
      if (medication) {
        const qtyToDeduct = medication.stock.quantityPerDose || 1;
        medication.stock.currentQuantity = Math.max(0, medication.stock.currentQuantity - qtyToDeduct);
        medication.stock.lastStockUpdate = new Date();
        await medication.save();
        dose.stockDeducted = true;

        // Check if low stock threshold triggered
        checkAndNotifyLowStock(medication).catch((err) =>
          console.error('[Dose] Low stock notification error:', err.message)
        );
      }
    }

    await dose.save();
    const populated = await DoseLog.findById(dose._id).populate('medicationId');

    res.status(200).json({
      success: true,
      message: 'Dose marked as taken and medicine inventory updated.',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

export const markDoseAsMissed = async (req, res, next) => {
  try {
    const dose = await DoseLog.findById(req.params.id);
    if (!dose) {
      return res.status(404).json({
        success: false,
        message: 'Dose not found.'
      });
    }

    if (dose.patientId.toString() !== req.user._id.toString() && req.user.role !== 'caregiver') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Not authorized.'
      });
    }

    dose.status = 'missed';
    if (req.body.notes) dose.notes = req.body.notes;
    await dose.save();

    res.status(200).json({
      success: true,
      message: 'Dose marked as missed.',
      data: dose
    });
  } catch (error) {
    next(error);
  }
};

export const generateDosesOnDemand = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.body;
    const start = startDate ? new Date(startDate) : new Date();
    const end = endDate ? new Date(endDate) : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

    const result = await generateDosesForPatient(req.user._id, start, end);

    res.status(200).json({
      success: true,
      message: `Generated ${result.generated} doses (${result.existing} already existed).`,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
