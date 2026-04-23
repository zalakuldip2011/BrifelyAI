import { ApiError } from '../utils/errors';
import prisma from '../config/database';

export class InvitationService {
  constructor(private prismaClient: typeof prisma = prisma) {}

  /**
   * Create an invitation for a user to join a project
   * Validates sender is project owner, receiver exists, and no duplicate invitations
   */
  async createInvitation(
    projectId: string,
    senderId: string,
    receiverId: string
  ): Promise<any> {
    // Verify project exists and sender is owner
    const project = await this.prismaClient.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new ApiError('Project not found', 404);
    }

    if (project.userId !== senderId) {
      throw new ApiError('Only project owner can invite members', 403);
    }

    // Verify receiver exists
    const receiver = await this.prismaClient.user.findUnique({
      where: { id: receiverId },
    });

    if (!receiver) {
      throw new ApiError('Receiver user not found', 404);
    }

    // Check if receiver is already a member
    const existingMember = await this.prismaClient.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: receiverId,
        },
      },
      select: ({
        id: true,
        removedAt: true,
      } as any),
    });

    if (existingMember && !existingMember.removedAt) {
      throw new ApiError('User is already a project member', 409);
    }

    // Check for pending invitation
    const existingInvitation = await this.prismaClient.projectInvitation.findUnique({
      where: {
        projectId_receiverId: {
          projectId,
          receiverId,
        },
      },
    });

    if (existingInvitation && existingInvitation.status === 'PENDING') {
      throw new ApiError('Pending invitation already exists for this user', 409);
    }

    // Create invitation
    const invitation = await this.prismaClient.projectInvitation.create({
      data: {
        projectId,
        senderId,
        receiverId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
      include: {
        sender: {
          select: { id: true, name: true, email: true },
        },
        receiver: {
          select: { id: true, name: true, email: true },
        },
        project: {
          select: { id: true, name: true },
        },
      },
    });

    return invitation;
  }

  /**
   * Get all pending invitations for a user
   */
    async getInvitationsForUser(userId: string, status?: string): Promise<any[]> {
    const where: any = { receiverId: userId };

    if (status) {
      where.status = status;
    }

    const invitations = await this.prismaClient.projectInvitation.findMany({
      where,
      include: {
        sender: {
          select: { id: true, name: true, email: true },
        },
        project: {
          select: { id: true, name: true, description: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invitations;
  }

  /**
   * Accept an invitation (add user as project member and update invitation status)
   * Uses transaction to ensure atomicity
   */
  async acceptInvitation(invitationId: string, userId: string): Promise<any> {
    // Fetch invitation
    const invitation = await this.prismaClient.projectInvitation.findUnique({
      where: { id: invitationId },
      include: {
        project: true,
        receiver: true,
      },
    });

    if (!invitation) {
      throw new ApiError('Invitation not found', 404);
    }

    if (invitation.receiverId !== userId) {
      throw new ApiError('You can only accept invitations sent to you', 403);
    }

    if (invitation.status !== 'PENDING') {
      throw new ApiError(`Invitation is already ${invitation.status}`, 400);
    }

    if (invitation.expiresAt && invitation.expiresAt < new Date()) {
      throw new ApiError('Invitation has expired', 400);
    }

    // Use transaction to atomically add member and update invitation
    const result = await this.prismaClient.$transaction(async (tx) => {
      // Add or reactivate user as project member
      const member = await tx.projectMember.upsert({
        where: {
          projectId_email: {
            projectId: invitation.projectId,
            email: invitation.receiver.email.toLowerCase(),
          },
        },
        create: {
          projectId: invitation.projectId,
          userId: userId,
          email: invitation.receiver.email.toLowerCase(),
          role: 'MEMBER',
        },
        update: {
          userId: userId,
          role: 'MEMBER',
          removedAt: null,
        } as any,
      });

      // Update invitation status
      const updatedInvitation = await tx.projectInvitation.update({
        where: { id: invitationId },
        data: { status: 'ACCEPTED' as any },
        include: {
          project: {
            select: { id: true, name: true },
          },
        },
      });

      return { member, invitation: updatedInvitation };
    });

    return result;
  }

  /**
   * Reject an invitation
   */
  async rejectInvitation(invitationId: string, userId: string): Promise<any> {
    const invitation = await this.prismaClient.projectInvitation.findUnique({
      where: { id: invitationId },
    });

    if (!invitation) {
      throw new ApiError('Invitation not found', 404);
    }

    if (invitation.receiverId !== userId) {
      throw new ApiError('You can only reject invitations sent to you', 403);
    }

    if (invitation.status !== 'PENDING') {
      throw new ApiError(`Invitation is already ${invitation.status}`, 400);
    }

    const updated = await this.prismaClient.projectInvitation.update({
      where: { id: invitationId },
      data: { status: 'REJECTED' as any },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    return updated;
  }

  /**
   * Cancel an invitation (for project owners)
   */
  async cancelInvitation(invitationId: string, userId: string): Promise<any> {
    const invitation = await this.prismaClient.projectInvitation.findUnique({
      where: { id: invitationId },
      include: { project: true },
    });

    if (!invitation) {
      throw new ApiError('Invitation not found', 404);
    }

    if (invitation.project.userId !== userId) {
      throw new ApiError('Only project owner can cancel invitations', 403);
    }

    if (invitation.status !== 'PENDING') {
      throw new ApiError('Can only cancel pending invitations', 400);
    }

    await this.prismaClient.projectInvitation.delete({
      where: { id: invitationId },
    });

    return { success: true, message: 'Invitation cancelled' };
  }

  /**
   * Get sent invitations for a project (for owner dashboard)
   */
  async getSentInvitationsForProject(projectId: string, senderId: string): Promise<any[]> {
    // Verify sender is project owner
    const project = await this.prismaClient.project.findUnique({
      where: { id: projectId },
    });

    if (!project || project.userId !== senderId) {
      throw new ApiError('Only project owner can view invitations', 403);
    }

    const invitations = await this.prismaClient.projectInvitation.findMany({
      where: { projectId },
      include: {
        receiver: {
          select: { id: true, name: true, email: true },
        },
        sender: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invitations;
  }
}

export const invitationService = new InvitationService();
