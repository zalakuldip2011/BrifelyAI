import nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import logger from '../config/logger';
import { userPreferencesService } from './userPreferences.service';

// ── Data shape passed to sendMeetingSummaryEmail ───────────────────────────

export interface ActionItemEmail {
  task: string;
  owner: string | null;
  deadline: string | null;
  priority?: 'high' | 'medium' | 'low';
}

export interface DecisionEmail {
  decision: string;
  context?: string;
  participants?: string[];
}

export interface MeetingSummaryEmailData {
  meetingId: string;
  meetingTitle: string;
  projectName?: string;
  meetingDateTime?: string;
  participants?: string[];
  executiveSummary: string;
  keyPoints: string[];
  actionItems: ActionItemEmail[];
  decisions: DecisionEmail[];
}

export interface MeetingSummaryEmailInput {
  meetingType: 'PROJECT' | 'INDIVIDUAL';
  projectId?: string;
  userId?: string;
  recipientName?: string;
  data: MeetingSummaryEmailData;
}

// ── Email Service ──────────────────────────────────────────────────────────

class EmailService {
  /**
   * Build a nodemailer transporter from SMTP env vars.
   * Returns null when SMTP credentials are not configured so callers can
   * skip sending gracefully instead of throwing.
   */
  private createTransporter(): nodemailer.Transporter | null {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
      return null;
    }

    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,   // true → TLS (port 465), false → STARTTLS
      auth: { user, pass },
    });
  }

  async sendSignupOtpEmail(input: {
    recipientEmail: string;
    recipientName?: string;
    otp: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const transporter = this.createTransporter();
    if (!transporter) {
      throw new Error('Email service is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS.');
    }

    const fromAddress = process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.SMTP_USER || 'no-reply@brieflyai.com';
    const greeting = this.resolveGreeting(input.recipientName);
    const safeOtp = escapeHtml(input.otp);

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your email</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#1d4ed8 0%,#2563eb 100%);padding:24px 28px;">
              <p style="margin:0;font-size:12px;color:#bfdbfe;letter-spacing:1px;text-transform:uppercase;">BrieflyAI Security</p>
              <h1 style="margin:8px 0 0;font-size:22px;color:#ffffff;font-weight:700;">Verify your email</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 28px;">
              <p style="margin:0;font-size:15px;color:#111827;">${greeting}</p>
              <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#374151;">
                Use the one-time password below to complete your BrieflyAI account signup.
              </p>
              <div style="margin:20px 0;padding:14px;border:1px dashed #93c5fd;border-radius:8px;background:#eff6ff;text-align:center;">
                <p style="margin:0;font-size:28px;letter-spacing:8px;font-weight:700;color:#1e3a8a;">${safeOtp}</p>
              </div>
              <p style="margin:0;font-size:13px;color:#6b7280;">
                This OTP expires in ${input.expiresInMinutes} minutes. If you did not request this, you can ignore this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await this.sendWithRetry(transporter, {
      from: fromAddress,
      to: input.recipientEmail,
      subject: 'Your BrieflyAI signup OTP',
      html,
    });

    logger.info('[Email] Signup OTP email delivered', {
      recipient: input.recipientEmail,
    });
  }

  async sendPasswordResetOtpEmail(input: {
    recipientEmail: string;
    recipientName?: string;
    otp: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const transporter = this.createTransporter();
    if (!transporter) {
      throw new Error('Email service is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS.');
    }

    const fromAddress = process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.SMTP_USER || 'no-reply@brieflyai.com';
    const greeting = this.resolveGreeting(input.recipientName);
    const safeOtp = escapeHtml(input.otp);

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset your password</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#0f766e 0%,#0d9488 100%);padding:24px 28px;">
              <p style="margin:0;font-size:12px;color:#99f6e4;letter-spacing:1px;text-transform:uppercase;">BrieflyAI Security</p>
              <h1 style="margin:8px 0 0;font-size:22px;color:#ffffff;font-weight:700;">Reset your password</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 28px;">
              <p style="margin:0;font-size:15px;color:#111827;">${greeting}</p>
              <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#374151;">
                Use the OTP below to verify your password reset request.
              </p>
              <div style="margin:20px 0;padding:14px;border:1px dashed #5eead4;border-radius:8px;background:#f0fdfa;text-align:center;">
                <p style="margin:0;font-size:28px;letter-spacing:8px;font-weight:700;color:#134e4a;">${safeOtp}</p>
              </div>
              <p style="margin:0;font-size:13px;color:#6b7280;">
                This OTP expires in ${input.expiresInMinutes} minutes. If you did not request this, please ignore this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await this.sendWithRetry(transporter, {
      from: fromAddress,
      to: input.recipientEmail,
      subject: 'Your BrieflyAI password reset OTP',
      html,
    });

    logger.info('[Email] Password reset OTP email delivered', {
      recipient: input.recipientEmail,
    });
  }

  /**
   * Fetch all project member emails (owner + members) for a given project.
   * Falls back to an empty array on DB error.
   */
  private async getProjectRecipients(projectId: string): Promise<Array<{ email: string; userId: string | null }>> {
    try {
      const rows = await prisma.$queryRaw<Array<{ email: string; userId: string | null }>>(
        Prisma.sql`
          SELECT src."email", src."userId"
          FROM (
            SELECT LOWER(pm."email") AS "email", pm."userId" AS "userId", pm."addedAt" AS "addedAt"
            FROM "project_members" pm
            WHERE pm."projectId" = ${projectId}
              AND pm."email" IS NOT NULL
              AND pm."email" <> ''
              AND pm."removedAt" IS NULL

            UNION ALL

            SELECT LOWER(u."email") AS "email", u."id" AS "userId", p."createdAt" AS "addedAt"
            FROM "projects" p
            JOIN "users" u ON u."id" = p."userId"
            WHERE p."id" = ${projectId}
              AND u."email" IS NOT NULL
              AND u."email" <> ''
          ) src
          ORDER BY src."email" ASC, src."addedAt" ASC
        `
      );
      return rows;
    } catch (error) {
      logger.warn('[Email] Failed to fetch project recipients:', error);
      return [];
    }
  }

  private async sendToProjectRecipients(
    transporter: nodemailer.Transporter,
    from: string,
    recipients: string[],
    subject: string,
    html: string,
  ): Promise<{ delivered: number; failed: Array<{ email: string; reason: string }> }> {
    let delivered = 0;
    const failed: Array<{ email: string; reason: string }> = [];

    for (const recipient of recipients) {
      try {
        await this.sendWithRetry(transporter, {
          from,
          to: recipient,
          subject,
          html,
        });
        delivered += 1;
      } catch (error) {
        failed.push({
          email: recipient,
          reason: (error as Error)?.message || 'unknown error',
        });
      }
    }

    return { delivered, failed };
  }

  /**
   * Fetch recipient profile for an individual meeting.
   */
  private async getUserRecipient(userId: string): Promise<{ email: string; name: string } | null> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true },
      });

      if (!user?.email) {
        return null;
      }

      return {
        email: user.email.toLowerCase(),
        name: user.name || 'there',
      };
    } catch (error) {
      logger.warn('[Email] Failed to fetch individual recipient:', error);
      return null;
    }
  }

  private resolveGreeting(name?: string, isTeam = false): string {
    if (isTeam) {
      return 'Hi Team,';
    }
    return `Hi ${escapeHtml(name || 'there')},`;
  }

  private formatDateTime(value?: string): string {
    if (!value) return 'Not available';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Not available';
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private async sendWithRetry(
    transporter: nodemailer.Transporter,
    mailOptions: nodemailer.SendMailOptions,
    maxAttempts = 3,
  ): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await transporter.sendMail(mailOptions);
        return;
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          const delayMs = attempt * 1000;
          logger.warn('[Email] Send failed, retrying...', {
            attempt,
            maxAttempts,
            delayMs,
            reason: (error as Error)?.message,
          });
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    throw lastError;
  }

  /**
   * Render a clean, professional HTML email for the meeting summary.
   */
  private buildHtmlBody(data: MeetingSummaryEmailData, greeting: string, meetingType: 'PROJECT' | 'INDIVIDUAL'): string {
    const priorityBadge = (p?: string) => {
      const colors: Record<string, string> = {
        high: '#dc2626',
        medium: '#d97706',
        low: '#16a34a',
      };
      if (!p) return '';
      const color = colors[p] ?? '#6b7280';
      return `<span style="background:${color};color:#fff;font-size:11px;padding:2px 6px;border-radius:3px;margin-left:6px;text-transform:uppercase;">${p}</span>`;
    };

    const keyPointsHtml = (data.keyPoints || []).length
      ? data.keyPoints
          .map(
            (pt) =>
              `<li style="margin-bottom:6px;color:#374151;">${escapeHtml(pt)}</li>`
          )
          .join('')
      : '<li style="color:#6b7280;">No key points recorded.</li>';

    const decisionsHtml = (data.decisions || []).length
      ? data.decisions
          .map((d) => {
            const participants =
              d.participants && d.participants.length > 0
                ? `<p style="margin:4px 0 0;font-size:13px;color:#6b7280;">Participants: ${escapeHtml(d.participants.join(', '))}</p>`
                : '';
            const ctx = d.context
              ? `<p style="margin:4px 0 0;font-size:13px;color:#4b5563;">${escapeHtml(d.context)}</p>`
              : '';
            return `
              <div style="border-left:3px solid #6366f1;padding:8px 12px;margin-bottom:10px;background:#f5f3ff;border-radius:0 4px 4px 0;">
                <p style="margin:0;font-weight:600;color:#1e1b4b;">${escapeHtml(d.decision)}</p>
                ${ctx}
                ${participants}
              </div>`;
          })
          .join('')
      : '<p style="color:#6b7280;">No decisions recorded.</p>';

    const actionItemsHtml = (data.actionItems || []).length
      ? data.actionItems
          .map((a) => {
            const owner = a.owner
              ? `<span style="color:#6b7280;">👤 ${escapeHtml(a.owner)}</span>`
              : '';
            const deadline = a.deadline
              ? `<span style="color:#6b7280;margin-left:12px;">📅 ${escapeHtml(a.deadline)}</span>`
              : '';
            return `
              <div style="border:1px solid #e5e7eb;border-radius:6px;padding:10px 14px;margin-bottom:8px;background:#fff;">
                <p style="margin:0 0 6px;font-weight:600;color:#111827;">
                  ${escapeHtml(a.task)}${priorityBadge(a.priority)}
                </p>
                <div style="font-size:13px;">${owner}${deadline}</div>
              </div>`;
          })
          .join('')
      : '<p style="color:#6b7280;">No action items recorded.</p>';

    const participantsHtml = (data.participants || []).length
      ? `<ul style="margin:0;padding-left:20px;">${(data.participants || [])
          .map((p) => `<li style="margin-bottom:6px;color:#374151;">${escapeHtml(p)}</li>`)
          .join('')}</ul>`
      : '<p style="color:#6b7280;margin:0;">Not available</p>';

    const meetingScope = meetingType === 'PROJECT'
      ? `Project: ${escapeHtml(data.projectName || 'N/A')}`
      : 'Meeting Type: Individual';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Meeting Summary</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%);padding:28px 32px;">
              <p style="margin:0;font-size:13px;color:#c4b5fd;letter-spacing:1px;text-transform:uppercase;">BrieflyAI · Meeting Summary</p>
              <h1 style="margin:8px 0 0;font-size:22px;color:#ffffff;font-weight:700;">${escapeHtml(data.meetingTitle)}</h1>
              <p style="margin:6px 0 0;font-size:14px;color:#ddd6fe;">${meetingScope}</p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:24px 32px 0;">
              <p style="margin:0;font-size:15px;color:#111827;">${greeting}</p>
              <p style="margin:8px 0 0;font-size:14px;color:#4b5563;line-height:1.6;">
                Your meeting has been processed successfully. Please find the summary details below.
              </p>
            </td>
          </tr>

          <!-- Meeting Metadata -->
          <tr>
            <td style="padding:20px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">📌 Meeting Details</h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#374151;line-height:1.7;">
                <tr>
                  <td style="padding:2px 0;width:160px;"><strong>Meeting Title</strong></td>
                  <td style="padding:2px 0;">${escapeHtml(data.meetingTitle || 'Untitled Meeting')}</td>
                </tr>
                <tr>
                  <td style="padding:2px 0;"><strong>Date & Time</strong></td>
                  <td style="padding:2px 0;">${escapeHtml(this.formatDateTime(data.meetingDateTime))}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Participants -->
          <tr>
            <td style="padding:20px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">👥 Participants</h2>
              ${participantsHtml}
            </td>
          </tr>

          <!-- Summary -->
          <tr>
            <td style="padding:28px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">📋 Executive Summary</h2>
              <p style="margin:0;color:#374151;line-height:1.7;font-size:15px;">${escapeHtml(data.executiveSummary || 'No summary available')}</p>
            </td>
          </tr>

          <!-- Key Points -->
          <tr>
            <td style="padding:24px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">✅ Key Points</h2>
              <ul style="margin:0;padding-left:20px;">${keyPointsHtml}</ul>
            </td>
          </tr>

          <!-- Decisions -->
          <tr>
            <td style="padding:24px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">🔑 Key Decisions</h2>
              ${decisionsHtml}
            </td>
          </tr>

          <!-- Action Items -->
          <tr>
            <td style="padding:24px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">⚡ Action Items</h2>
              ${actionItemsHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:28px 32px;margin-top:8px;border-top:1px solid #e5e7eb;">
              <p style="margin:0 0 8px;font-size:14px;color:#374151;text-align:left;line-height:1.6;">
                Best regards,<br/>BrieflyAI Assistant
              </p>
              <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
                This email was automatically generated by <strong>BrieflyAI</strong> after your meeting was processed.<br/>
                You are receiving this notification based on your meeting participation settings.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  /**
   * Send the post-meeting summary email to all project team members.
   *
   * - Silently skips if SMTP is not configured.
   * - Silently skips if the project has no members.
   * - Never throws – email failure must NOT break the main processing flow.
   */
  async sendMeetingSummaryEmail(projectId: string, data: MeetingSummaryEmailData): Promise<void>;
  async sendMeetingSummaryEmail(input: MeetingSummaryEmailInput): Promise<void>;
  async sendMeetingSummaryEmail(
    projectIdOrInput: string | MeetingSummaryEmailInput,
    dataArg?: MeetingSummaryEmailData
  ): Promise<void> {
    try {
      let input: MeetingSummaryEmailInput;

      // Backward compatibility: existing callers pass (projectId, data)
      if (typeof projectIdOrInput === 'string') {
        if (!dataArg) {
          logger.warn('[Email] Missing email data payload for project notification');
          return;
        }

        input = {
          meetingType: 'PROJECT',
          projectId: projectIdOrInput,
          data: dataArg,
        };
      } else {
        input = projectIdOrInput;
      }

      const transporter = this.createTransporter();
      if (!transporter) {
        logger.warn(
          '[Email] SMTP credentials not configured (SMTP_HOST / SMTP_USER / SMTP_PASS). Skipping meeting summary email.'
        );
        return;
      }

      let recipients: string[] = [];
      let greetingName = input.recipientName;

      if (input.meetingType === 'PROJECT') {
        if (!input.projectId) {
          logger.warn('[Email] Missing projectId for project meeting email');
          return;
        }
        const projectRecipients = await this.getProjectRecipients(input.projectId);
        // Project summaries are team-level notifications and should reach all members.
        recipients = Array.from(
          new Set(
            projectRecipients
              .map((recipient) => recipient.email?.trim().toLowerCase())
              .filter((email): email is string => !!email)
          )
        );
      } else {
        if (!input.userId) {
          logger.warn('[Email] Missing userId for individual meeting email');
          return;
        }

        const enabled = await userPreferencesService.isEmailSummaryEnabled(input.userId);
        if (!enabled) {
          logger.info('[Email] Individual summary email disabled by user preference', {
            userId: input.userId,
            meetingId: input.data.meetingId,
          });
          return;
        }

        const userRecipient = await this.getUserRecipient(input.userId);
        if (userRecipient) {
          recipients = [userRecipient.email];
          greetingName = greetingName || userRecipient.name;
        }
      }

      if (recipients.length === 0) {
        logger.info('[Email] No recipients found – skipping email notification', {
          projectId: input.projectId,
          userId: input.userId,
          meetingId: input.data.meetingId,
        });
        return;
      }

      const htmlBody = this.buildHtmlBody(
        input.data,
        this.resolveGreeting(greetingName, input.meetingType === 'PROJECT'),
        input.meetingType,
      );
      const fromAddress =
        process.env.SMTP_FROM ||
        `"BrieflyAI" <${process.env.SMTP_USER}>`;

      const subject = `Meeting Summary - ${input.data.meetingTitle || 'Untitled Meeting'}`;
      let deliveredCount = 0;
      let failedCount = 0;
      const requestedRecipients = recipients.length;

      if (input.meetingType === 'PROJECT') {
        const result = await this.sendToProjectRecipients(
          transporter,
          fromAddress,
          recipients,
          subject,
          htmlBody,
        );

        deliveredCount = result.delivered;
        failedCount = result.failed.length;

        logger.info('[Email] Project summary delivery result', {
          meetingId: input.data.meetingId,
          projectId: input.projectId,
          requestedRecipients,
          delivered: result.delivered,
          failed: result.failed.length,
        });

        if (result.failed.length > 0) {
          logger.warn('[Email] Some project summary emails failed', {
            meetingId: input.data.meetingId,
            projectId: input.projectId,
            failedRecipients: result.failed,
          });
        }
      } else {
        await this.sendWithRetry(transporter, {
          from: fromAddress,
          to: recipients,
          subject,
          html: htmlBody,
        });

        deliveredCount = recipients.length;
      }

      if (deliveredCount === requestedRecipients && failedCount === 0) {
        logger.info('[Email] ✅ Meeting summary email delivered', {
          meetingId: input.data.meetingId,
          projectId: input.projectId,
          userId: input.userId,
          meetingType: input.meetingType,
          recipientCount: deliveredCount,
        });
      } else if (deliveredCount > 0) {
        logger.warn('[Email] ⚠️ Meeting summary email partially delivered', {
          meetingId: input.data.meetingId,
          projectId: input.projectId,
          userId: input.userId,
          meetingType: input.meetingType,
          requestedRecipients,
          delivered: deliveredCount,
          failed: failedCount,
        });
      } else {
        logger.error('[Email] ❌ Meeting summary email delivery failed', {
          meetingId: input.data.meetingId,
          projectId: input.projectId,
          userId: input.userId,
          meetingType: input.meetingType,
          requestedRecipients,
          delivered: deliveredCount,
          failed: failedCount,
        });
      }
    } catch (error) {
      // Intentionally swallowed – email failure must never break the AI pipeline.
      logger.error('[Email] Failed to send meeting summary email:', error);
    }
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Basic HTML entity escaping to prevent XSS in the email template. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const emailService = new EmailService();
