import express from 'express';
import {
  getMedications,
  getMedicationById,
  createMedication,
  updateMedication,
  deleteMedication
} from '../controllers/medicationController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { validate } from '../middleware/validate.js';
import { medicationSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getMedications);
router.get('/:id', getMedicationById);

// Patient only actions
router.post('/', authorize('patient'), validate(medicationSchema), createMedication);
router.put('/:id', authorize('patient'), updateMedication);
router.delete('/:id', authorize('patient'), deleteMedication);

export default router;
