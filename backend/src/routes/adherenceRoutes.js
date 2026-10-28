import express from 'express';
import { getAdherenceStats } from '../controllers/adherenceController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/stats', getAdherenceStats);

export default router;
