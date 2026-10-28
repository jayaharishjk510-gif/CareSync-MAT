import express from 'express';
import {
  inviteCaregiver,
  getCaregiverInvitations,
  respondToInvitation,
  getLinkedCaregivers,
  updateConsentAndPermissions,
  unlinkCaregiver,
  getLinkedPatients
} from '../controllers/caregiverController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { validate } from '../middleware/validate.js';
import { inviteCaregiverSchema, updateConsentSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

// Patient endpoints
router.post('/invite', authorize('patient'), validate(inviteCaregiverSchema), inviteCaregiver);
router.get('/linked', authorize('patient'), getLinkedCaregivers);
router.put('/linked/:id/consent', authorize('patient'), validate(updateConsentSchema), updateConsentAndPermissions);
router.delete('/linked/:id', unlinkCaregiver);

// Caregiver endpoints
router.get('/invitations', authorize('caregiver'), getCaregiverInvitations);
router.post('/invitations/:id/respond', authorize('caregiver'), respondToInvitation);
router.get('/patients', authorize('caregiver'), getLinkedPatients);

export default router;
