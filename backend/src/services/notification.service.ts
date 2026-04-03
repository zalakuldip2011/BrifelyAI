import prisma from '../config/database';

export class NotificationService {
  constructor(private prismaClient: typeof prisma = prisma) {}

  /**
   * Create a notification for a user
   */
  async createNotification(
    userId: string,
    type: string,
    title: string,
    message: string,
    data?: any
  ): Promise<any> {
    const notification = await this.prismaClient.notification.create({
      data: {
        userId,
        title,
        message,
        data: data || {},
        type: type as any,
      },
    });

    return notification;
  }

  /**
   * Create invitation notification
   */
  async createInvitationNotification(
    userId: string,
    projectName: string,
    senderName: string,
    invitationId: string,
    projectId: string
  ): Promise<any> {
    return this.createNotification(
      userId,
      'INVITATION',
      `Project Invitation: ${projectName}`,
      `${senderName} invited you to join the project "${projectName}". Click to view invitation.`,
      {
        invitationId,
        projectId,
        type: 'INVITATION',
      }
    );
  }

  /**
   * Create member added notification
   */
  async createMemberAddedNotification(
    userId: string,
    projectName: string,
    newMemberName: string
  ): Promise<any> {
    return this.createNotification(
      userId,
      'MEMBER_ADDED',
      `New Member: ${projectName}`,
      `${newMemberName} joined the project "${projectName}".`,
      {
        type: 'MEMBER_ADDED',
      }
    );
  }

  /**
   * Create member removed notification
   */
  async createMemberRemovedNotification(
    userId: string,
    projectName: string,
    removedMemberName: string
  ): Promise<any> {
    return this.createNotification(
      userId,
      'MEMBER_REMOVED',
      `${removedMemberName} Left: ${projectName}`,
      `${removedMemberName} is no longer part of the project "${projectName}".`,
      {
        type: 'MEMBER_REMOVED',
      }
    );
  }

  /**
   * Get all notifications for a user
   */
  async getNotificationsForUser(userId: string, limit: number = 50): Promise<any[]> {
    const notifications = await this.prismaClient.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return notifications;
  }

  /**
   * Get unread notifications for a user
   */
  async getUnreadNotificationsForUser(userId: string): Promise<any[]> {
    const notifications = await this.prismaClient.notification.findMany({
      where: {
        userId,
        read: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    return notifications;
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<any> {
    const notification = await this.prismaClient.notification.update({
      where: { id: notificationId },
      data: {
        read: true,
        readAt: new Date(),
      },
    });

    return notification;
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string): Promise<{ count: number }> {
    const result = await this.prismaClient.notification.updateMany({
      where: {
        userId,
        read: false,
      },
      data: {
        read: true,
        readAt: new Date(),
      },
    });

    return { count: result.count };
  }

  /**
   * Delete a notification
   */
  async deleteNotification(notificationId: string): Promise<void> {
    await this.prismaClient.notification.delete({
      where: { id: notificationId },
    });
  }

  /**
   * Delete all notifications for a user
   */
  async deleteAllNotifications(userId: string): Promise<{ count: number }> {
    const result = await this.prismaClient.notification.deleteMany({
      where: { userId },
    });

    return { count: result.count };
  }

  /**
   * Get unread count for a user
   */
  async getUnreadCount(userId: string): Promise<number> {
    const count = await this.prismaClient.notification.count({
      where: {
        userId,
        read: false,
      },
    });

    return count;
  }
}

export const notificationService = new NotificationService();
