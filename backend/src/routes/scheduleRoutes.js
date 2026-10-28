import express from 'express';
import {
  getSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule
} from '../controllers/scheduleController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { validate } from '../middleware/validate.js';
import { scheduleSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getSchedules);
router.post('/', authorize('patient'), validate(scheduleSchema), createSchedule);
router.put('/:id', authorize('patient'), updateSchedule);
router.delete('/:id', authorize('patient'), deleteSchedule);

export default router;
