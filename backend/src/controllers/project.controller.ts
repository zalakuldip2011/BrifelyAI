import { Response, NextFunction } from 'express';
import { ProjectService } from '../services/project.service';
import { notificationService } from '../services/notification.service';
import { ApiResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';
import { AddProjectMemberInput } from '../validators/project.validator';

export class ProjectController {
  static async create(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.create(req.userId, req.body);

      res.status(201).json(
        ApiResponse.success(project, 'Project created successfully', 201)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json(ApiResponse.error(error.message, 400));
      } else {
        next(error);
      }
    }
  }

  static async getAll(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const projects = await ProjectService.getAll(req.userId);

      res.status(200).json(
        ApiResponse.success(projects, 'Projects fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async getById(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.getById(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(project, 'Project fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async update(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const project = await ProjectService.update(
        req.userId,
        req.params.id,
        req.body
      );

      res.status(200).json(
        ApiResponse.success(project, 'Project updated successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async delete(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const result = await ProjectService.delete(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(result, 'Project deleted successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async getStats(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const stats = await ProjectService.getStats(req.userId, req.params.id);

      res.status(200).json(
        ApiResponse.success(stats, 'Project stats fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async addMember(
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
      const { email } = req.body as AddProjectMemberInput;
      const invitation = await ProjectService.addMember(req.userId, projectId, email);

      await notificationService.createInvitationNotification(
        invitation.receiverId,
        invitation.projectName,
        invitation.senderName,
        invitation.id,
        projectId
      );

      res.status(201).json(
        ApiResponse.success(invitation, 'Join request sent successfully', 201)
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'FORBIDDEN') {
          res.status(403).json(ApiResponse.error('Only project owner can add members', 403));
          return;
        }
        if (error.message === 'MEMBER_EXISTS') {
          res.status(409).json(ApiResponse.error('User is already a member of this project', 409));
          return;
        }
        if (error.message === 'INVITATION_PENDING') {
          res.status(409).json(ApiResponse.error('A pending join request already exists for this user', 409));
          return;
        }
        if (error.message === 'Project not found') {
          res.status(404).json(ApiResponse.error(error.message, 404));
          return;
        }
        res.status(400).json(ApiResponse.error(error.message, 400));
        return;
      }
      next(error);
    }
  }

  static async addMemberByEmail(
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
      const { email } = req.body as AddProjectMemberInput;
      const invitation = await ProjectService.addMemberByEmail(req.userId, projectId, email);

      await notificationService.createInvitationNotification(
        invitation.receiverId,
        invitation.projectName,
        invitation.senderName,
        invitation.id,
        projectId
      );

      res.status(201).json(
        ApiResponse.success(invitation, 'Join request sent successfully', 201)
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'FORBIDDEN') {
          res.status(403).json(ApiResponse.error('Only project owner can add members', 403));
          return;
        }
        if (error.message === 'USER_NOT_FOUND') {
          res.status(404).json(ApiResponse.error('User not found', 404));
          return;
        }
        if (error.message === 'MEMBER_EXISTS') {
          res.status(409).json(ApiResponse.error('Already a member', 409));
          return;
        }
        if (error.message === 'INVITATION_PENDING') {
          res.status(409).json(ApiResponse.error('A pending join request already exists', 409));
          return;
        }
        if (error.message === 'Project not found') {
          res.status(404).json(ApiResponse.error(error.message, 404));
          return;
        }
        if (error.message === 'CANNOT_ADD_SELF') {
          res.status(409).json(ApiResponse.error('Cannot add yourself as member', 409));
          return;
        }
        res.status(400).json(ApiResponse.error(error.message, 400));
        return;
      }
      next(error);
    }
  }

  static async removeMember(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { projectId, userId } = req.params;
      const result = await ProjectService.removeMember(req.userId, projectId, userId);

      res.status(200).json(
        ApiResponse.success(result, 'Project member removed successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'FORBIDDEN') {
          res.status(403).json(ApiResponse.error('Only project owner can remove members', 403));
          return;
        }
        if (error.message === 'Project not found') {
          res.status(404).json(ApiResponse.error(error.message, 404));
          return;
        }
        if (error.message === 'USER_NOT_FOUND') {
          res.status(404).json(ApiResponse.error('User not found', 404));
          return;
        }
        if (error.message === 'MEMBER_NOT_FOUND') {
          res.status(404).json(ApiResponse.error('Member not found', 404));
          return;
        }
        if (error.message === 'CANNOT_REMOVE_OWNER') {
          res.status(400).json(ApiResponse.error('Cannot remove project owner', 400));
          return;
        }
        if (error.message === 'CANNOT_REMOVE_SELF') {
          res.status(400).json(ApiResponse.error('Cannot remove yourself', 400));
          return;
        }
        res.status(400).json(ApiResponse.error(error.message, 400));
        return;
      }
      next(error);
    }
  }

  static async removeMemberById(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { projectId, memberId } = req.params;
      const result = await ProjectService.removeMemberById(req.userId, projectId, memberId);

      res.status(200).json(
        ApiResponse.success(result, 'Project member removed successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'FORBIDDEN') {
          res.status(403).json(ApiResponse.error('Only project owner can remove members', 403));
          return;
        }
        if (error.message === 'Project not found') {
          res.status(404).json(ApiResponse.error(error.message, 404));
          return;
        }
        if (error.message === 'MEMBER_NOT_FOUND') {
          res.status(404).json(ApiResponse.error('Member not found', 404));
          return;
        }
        if (error.message === 'CANNOT_REMOVE_OWNER') {
          res.status(400).json(ApiResponse.error('Cannot remove project owner', 400));
          return;
        }
        if (error.message === 'CANNOT_REMOVE_SELF') {
          res.status(400).json(ApiResponse.error('Cannot remove yourself', 400));
          return;
        }
        res.status(400).json(ApiResponse.error(error.message, 400));
        return;
      }
      next(error);
    }
  }

  static async listMembers(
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
      const members = await ProjectService.listMembers(req.userId, projectId);

      res.status(200).json(
        ApiResponse.success(members, 'Project members fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'FORBIDDEN') {
          res.status(403).json(ApiResponse.error('Only project owner can view members', 403));
          return;
        }
        if (error.message === 'Project not found') {
          res.status(404).json(ApiResponse.error(error.message, 404));
          return;
        }
        res.status(400).json(ApiResponse.error(error.message, 400));
        return;
      }
      next(error);
    }
  }
}
