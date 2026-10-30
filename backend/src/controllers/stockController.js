import { Medication } from '../models/Medication.js';
import { RefillHistory } from '../models/RefillHistory.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';

export const getStockOverview = async (req, res, next) => {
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
              medications: [],
              lowStockCount: 0,
              lowStockMedications: []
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
          message: 'Access denied: You do not have consent to view stock.'
        });
      }
      targetPatientId = patientId;
    }

    const medications = await Medication.find({
      patientId: targetPatientId,
      isActive: true
    }).select('name form dosageAmount dosageUnit stock prescribingDoctor');

    const lowStockMeds = medications.filter(
      (m) => m.stock.currentQuantity <= m.stock.lowStockThreshold
    );

    res.status(200).json({
      success: true,
      data: {
        medications,
        lowStockCount: lowStockMeds.length,
        lowStockMedications: lowStockMeds
      }
    });
  } catch (error) {
    next(error);
  }
};

export const addRefill = async (req, res, next) => {
  try {
    const { medicationId, quantityAdded, notes } = req.body;

    const medication = await Medication.findOne({
      _id: medicationId,
      patientId: req.user._id
    });

    if (!medication) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found or unauthorized.'
      });
    }

    const previousQuantity = medication.stock.currentQuantity;
    const newQuantity = previousQuantity + Number(quantityAdded);

    medication.stock.currentQuantity = newQuantity;
    medication.stock.lastStockUpdate = new Date();
    await medication.save();

    const refillRecord = await RefillHistory.create({
      medicationId,
      patientId: req.user._id,
      quantityAdded: Number(quantityAdded),
      previousQuantity,
      newQuantity,
      notes: notes || '',
      recordedBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: `Successfully added ${quantityAdded} units to stock.`,
      data: {
        medication,
        refill: refillRecord
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getRefillHistory = async (req, res, next) => {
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
          targetPatientId = firstRel.patientId;
        }
      } else {
        targetPatientId = patientId;
      }
    }

    const { medicationId, page = 1, limit = 15 } = req.query;
    const query = { patientId: targetPatientId };

    if (medicationId) {
      query.medicationId = medicationId;
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [history, totalCount] = await Promise.all([
      RefillHistory.find(query)
        .populate('medicationId', 'name form dosageAmount dosageUnit')
        .populate('recordedBy', 'name role')
        .sort({ refillDate: -1 })
        .skip(skip)
        .limit(limitNum),
      RefillHistory.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        history,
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
