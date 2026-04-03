import { Router } from 'express';
import { InvitationController } from '../controllers/invitation.controller';
import { protect } from '../middleware/auth';

const router = Router();

// All invitation routes require authentication
router.use(protect);

// Create invitation
router.post('/', InvitationController.createInvitation);

// Get user's invitations
router.get('/', InvitationController.getMyInvitations);

// Accept invitation
router.post('/:invitationId/accept', InvitationController.acceptInvitation);

// Reject invitation
router.post('/:invitationId/reject', InvitationController.rejectInvitation);

// Cancel invitation (for project owners)
router.delete('/:invitationId', InvitationController.cancelInvitation);

// Get sent invitations for a project
router.get('/project/:projectId/sent', InvitationController.getSentInvitations);

export default router;
