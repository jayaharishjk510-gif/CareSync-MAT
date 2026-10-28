import { CaregiverRelationship } from '../models/CaregiverRelationship.js';
import { User } from '../models/User.js';
import { dispatchNotification } from '../services/notificationService.js';

export const inviteCaregiver = async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (normalizedEmail === req.user.email.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot invite yourself as a caregiver.'
      });
    }

    // Check if relationship already exists
    const existing = await CaregiverRelationship.findOne({
      patientId: req.user._id,
      invitedEmail: normalizedEmail
    });

    if (existing && existing.status !== 'revoked' && existing.status !== 'rejected') {
      return res.status(400).json({
        success: false,
        message: `An invitation is already ${existing.status} for this email address.`
      });
    }

    // Check if user with this email exists
    const caregiverUser = await User.findOne({ email: normalizedEmail });

    let relationship;
    if (existing) {
      existing.status = 'pending';
      existing.caregiverId = caregiverUser ? caregiverUser._id : undefined;
      existing.patientConsentGranted = true;
      existing.invitedAt = new Date();
      relationship = await existing.save();
    } else {
      relationship = await CaregiverRelationship.create({
        patientId: req.user._id,
        caregiverId: caregiverUser ? caregiverUser._id : undefined,
        invitedEmail: normalizedEmail,
        status: 'pending',
        patientConsentGranted: true
      });
    }

    // Send invitation notification if user exists
    if (caregiverUser) {
      await dispatchNotification({
        recipientId: caregiverUser._id,
        patientId: req.user._id,
        type: 'invitation',
        channel: 'in_app',
        message: `${req.user.name} has invited you to connect as their caregiver on CareSync.`
      });
    }

    res.status(201).json({
      success: true,
      message: `Invitation sent to ${normalizedEmail}.`,
      data: relationship
    });
  } catch (error) {
    next(error);
  }
};

export const getCaregiverInvitations = async (req, res, next) => {
  try {
    const invitations = await CaregiverRelationship.find({
      $or: [
        { caregiverId: req.user._id },
        { invitedEmail: req.user.email.toLowerCase() }
      ],
      status: 'pending'
    }).populate('patientId', 'name email phone');

    res.status(200).json({
      success: true,
      data: invitations
    });
  } catch (error) {
    next(error);
  }
};

export const respondToInvitation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'accept' or 'reject'

    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be either "accept" or "reject".'
      });
    }

    const invitation = await CaregiverRelationship.findOne({
      _id: id,
      $or: [
        { caregiverId: req.user._id },
        { invitedEmail: req.user.email.toLowerCase() }
      ]
    });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: 'Invitation not found or unauthorized.'
      });
    }

    invitation.caregiverId = req.user._id;
    invitation.status = action === 'accept' ? 'accepted' : 'rejected';
    if (action === 'accept') {
      invitation.acceptedAt = new Date();
    }
    await invitation.save();

    // Notify patient
    await dispatchNotification({
      recipientId: invitation.patientId,
      patientId: invitation.patientId,
      type: 'invitation',
      channel: 'in_app',
      message: `${req.user.name} has ${action}ed your caregiver invitation.`
    });

    res.status(200).json({
      success: true,
      message: `Invitation ${action}ed successfully.`,
      data: invitation
    });
  } catch (error) {
    next(error);
  }
};

export const getLinkedCaregivers = async (req, res, next) => {
  try {
    const caregivers = await CaregiverRelationship.find({
      patientId: req.user._id
    })
      .populate('caregiverId', 'name email phone')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: caregivers
    });
  } catch (error) {
    next(error);
  }
};

export const updateConsentAndPermissions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { patientConsentGranted, permissions } = req.body;

    const relationship = await CaregiverRelationship.findOne({
      _id: id,
      patientId: req.user._id
    });

    if (!relationship) {
      return res.status(404).json({
        success: false,
        message: 'Caregiver relationship not found.'
      });
    }

    if (patientConsentGranted !== undefined) {
      relationship.patientConsentGranted = patientConsentGranted;
      if (!patientConsentGranted) {
        relationship.revokedAt = new Date();
      }
    }

    if (permissions) {
      if (permissions.viewSchedules !== undefined) relationship.permissions.viewSchedules = permissions.viewSchedules;
      if (permissions.viewAdherence !== undefined) relationship.permissions.viewAdherence = permissions.viewAdherence;
      if (permissions.receiveMissedDoseAlerts !== undefined) relationship.permissions.receiveMissedDoseAlerts = permissions.receiveMissedDoseAlerts;
      if (permissions.receiveLowStockAlerts !== undefined) relationship.permissions.receiveLowStockAlerts = permissions.receiveLowStockAlerts;
    }

    await relationship.save();

    res.status(200).json({
      success: true,
      message: 'Consent and permissions updated successfully.',
      data: relationship
    });
  } catch (error) {
    next(error);
  }
};

export const unlinkCaregiver = async (req, res, next) => {
  try {
    const { id } = req.params;

    const relationship = await CaregiverRelationship.findOne({
      _id: id,
      $or: [{ patientId: req.user._id }, { caregiverId: req.user._id }]
    });

    if (!relationship) {
      return res.status(404).json({
        success: false,
        message: 'Relationship not found or unauthorized.'
      });
    }

    relationship.status = 'revoked';
    relationship.patientConsentGranted = false;
    relationship.revokedAt = new Date();
    await relationship.save();

    res.status(200).json({
      success: true,
      message: 'Caregiver relationship unlinked.'
    });
  } catch (error) {
    next(error);
  }
};

export const getLinkedPatients = async (req, res, next) => {
  try {
    const relationships = await CaregiverRelationship.find({
      caregiverId: req.user._id,
      status: 'accepted'
    }).populate('patientId', 'name email phone timeZone dateOfBirth');

    res.status(200).json({
      success: true,
      data: relationships
    });
  } catch (error) {
    next(error);
  }
};
