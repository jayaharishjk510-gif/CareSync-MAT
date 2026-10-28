import express from 'express';
import {
  getStockOverview,
  addRefill,
  getRefillHistory
} from '../controllers/stockController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { validate } from '../middleware/validate.js';
import { refillSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/overview', getStockOverview);
router.post('/refill', authorize('patient'), validate(refillSchema), addRefill);
router.get('/refills', authorize('patient'), getRefillHistory);

export default router;
