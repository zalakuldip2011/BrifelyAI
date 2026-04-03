import prisma from '../config/database';
import logger from '../config/logger';

export interface NotificationPreferences {
  emailSummaryEnabled: boolean;
}

class UserPreferencesService {
  private initialized = false;

  private async ensureTable(): Promise<void> {
    if (this.initialized) {
      return;
    }

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "user_notification_settings" (
        "userId" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
        "emailSummaryEnabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW()
      )
    `);

    this.initialized = true;
  }

  async getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
    await this.ensureTable();

    const rows = await prisma.$queryRawUnsafe<Array<{ emailSummaryEnabled: boolean }>>(
      `SELECT "emailSummaryEnabled" FROM "user_notification_settings" WHERE "userId" = $1 LIMIT 1`,
      userId,
    );

    return {
      emailSummaryEnabled: rows[0]?.emailSummaryEnabled ?? true,
    };
  }

  async updateNotificationPreferences(userId: string, data: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    await this.ensureTable();

    const current = await this.getNotificationPreferences(userId);
    const next: NotificationPreferences = {
      emailSummaryEnabled: data.emailSummaryEnabled ?? current.emailSummaryEnabled,
    };

    await prisma.$executeRawUnsafe(
      `
        INSERT INTO "user_notification_settings" ("userId", "emailSummaryEnabled", "updatedAt")
        VALUES ($1, $2, NOW())
        ON CONFLICT ("userId") DO UPDATE SET
          "emailSummaryEnabled" = EXCLUDED."emailSummaryEnabled",
          "updatedAt" = NOW()
      `,
      userId,
      next.emailSummaryEnabled,
    );

    logger.info('[Preferences] Notification preferences updated', {
      userId,
      emailSummaryEnabled: next.emailSummaryEnabled,
    });

    return next;
  }

  async isEmailSummaryEnabled(userId: string): Promise<boolean> {
    const prefs = await this.getNotificationPreferences(userId);
    return prefs.emailSummaryEnabled;
  }
}

export const userPreferencesService = new UserPreferencesService();
