import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { invitationService } from '../services/invitation.service';
import { notificationService } from '../services/notification.service';
import { ApiResponse } from '../utils/response';
import { ApiError } from '../utils/errors';

export class InvitationController {
  /**
   * Create an invitation for a user to join a project
   */
  static async createInvitation(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { projectId, receiverId } = req.body;

      if (!projectId || !receiverId) {
        res.status(400).json(ApiResponse.error('projectId and receiverId are required', 400));
        return;
      }

      const invitation = await invitationService.createInvitation(projectId, req.userId, receiverId);

      // Create notification for receiver
      await notificationService.createInvitationNotification(
        receiverId,
        invitation.project.name,
        invitation.sender.name,
        invitation.id,
        projectId
      );

      res.status(201).json(
        ApiResponse.success(invitation, 'Invitation created successfully', 201)
      );
    } catch (error) {
      if (error instanceof ApiError) {
        res.status(error.statusCode).json(ApiResponse.error(error.message, error.statusCode));
      } else {
        next(error);
      }
    }
  }

  /**
   * Get all invitations for the authenticated user
   */
  static async getMyInvitations(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const status = req.query.status as string | undefined;
      const invitations = await invitationService.getInvitationsForUser(req.userId, status as any);

      res.status(200).json(
        ApiResponse.success(invitations, 'Invitations fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Accept an invitation
   */
  static async acceptInvitation(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { invitationId } = req.params;

      if (!invitationId) {
        res.status(400).json(ApiResponse.error('invitationId is required', 400));
        return;
      }

      const result = await invitationService.acceptInvitation(invitationId, req.userId);

      res.status(200).json(
        ApiResponse.success(result, 'Invitation accepted successfully', 200)
      );
    } catch (error) {
      if (error instanceof ApiError) {
        res.status(error.statusCode).json(ApiResponse.error(error.message, error.statusCode));
      } else {
        next(error);
      }
    }
  }

  /**
   * Reject an invitation
   */
  static async rejectInvitation(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { invitationId } = req.params;

      if (!invitationId) {
        res.status(400).json(ApiResponse.error('invitationId is required', 400));
        return;
      }

      const result = await invitationService.rejectInvitation(invitationId, req.userId);

      res.status(200).json(
        ApiResponse.success(result, 'Invitation rejected successfully', 200)
      );
    } catch (error) {
      if (error instanceof ApiError) {
        res.status(error.statusCode).json(ApiResponse.error(error.message, error.statusCode));
      } else {
        next(error);
      }
    }
  }

  /**
   * Cancel an invitation (for project owners)
   */
  static async cancelInvitation(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { invitationId } = req.params;

      if (!invitationId) {
        res.status(400).json(ApiResponse.error('invitationId is required', 400));
        return;
      }

      const result = await invitationService.cancelInvitation(invitationId, req.userId);

      res.status(200).json(
        ApiResponse.success(result, 'Invitation cancelled successfully', 200)
      );
    } catch (error) {
      if (error instanceof ApiError) {
        res.status(error.statusCode).json(ApiResponse.error(error.message, error.statusCode));
      } else {
        next(error);
      }
    }
  }

  /**
   * Get sent invitations for a project (project owner only)
   */
  static async getSentInvitations(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { projectId } = req.params;

      if (!projectId) {
        res.status(400).json(ApiResponse.error('projectId is required', 400));
        return;
      }

      const invitations = await invitationService.getSentInvitationsForProject(projectId, req.userId);

      res.status(200).json(
        ApiResponse.success(invitations, 'Sent invitations fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof ApiError) {
        res.status(error.statusCode).json(ApiResponse.error(error.message, error.statusCode));
      } else {
        next(error);
      }
    }
  }
}
