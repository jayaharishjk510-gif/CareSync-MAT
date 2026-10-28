import express from 'express';
import {
  getTodayDoses,
  getDoseHistory,
  markDoseAsTaken,
  markDoseAsMissed,
  generateDosesOnDemand
} from '../controllers/doseController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.use(authenticate);

router.get('/today', getTodayDoses);
router.get('/history', getDoseHistory);
router.post('/:id/take', markDoseAsTaken);
router.post('/:id/miss', markDoseAsMissed);
router.post('/generate', authorize('patient'), generateDosesOnDemand);

export default router;
