import nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import logger from '../config/logger';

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
  projectName: string;
  executiveSummary: string;
  keyPoints: string[];
  actionItems: ActionItemEmail[];
  decisions: DecisionEmail[];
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

  /**
   * Fetch all project member emails (owner + members) for a given project.
   * Falls back to an empty array on DB error.
   */
  private async getProjectRecipients(projectId: string): Promise<string[]> {
    try {
      const rows = await prisma.$queryRaw<Array<{ email: string }>>(
        Prisma.sql`
          SELECT DISTINCT LOWER("email") AS "email"
          FROM "project_members"
          WHERE "projectId" = ${projectId}
            AND "email" IS NOT NULL
            AND "email" <> ''
          ORDER BY "role" ASC, "addedAt" ASC
        `
      );
      return rows.map((r) => r.email);
    } catch (error) {
      logger.warn('[Email] Failed to fetch project recipients:', error);
      return [];
    }
  }

  /**
   * Render a clean, professional HTML email for the meeting summary.
   */
  private buildHtmlBody(data: MeetingSummaryEmailData): string {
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

    const keyPointsHtml = data.keyPoints.length
      ? data.keyPoints
          .map(
            (pt) =>
              `<li style="margin-bottom:6px;color:#374151;">${escapeHtml(pt)}</li>`
          )
          .join('')
      : '<li style="color:#6b7280;">No key points recorded.</li>';

    const decisionsHtml = data.decisions.length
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

    const actionItemsHtml = data.actionItems.length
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
              <p style="margin:6px 0 0;font-size:14px;color:#ddd6fe;">Project: ${escapeHtml(data.projectName)}</p>
            </td>
          </tr>

          <!-- Summary -->
          <tr>
            <td style="padding:28px 32px 0;">
              <h2 style="margin:0 0 10px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">📋 Executive Summary</h2>
              <p style="margin:0;color:#374151;line-height:1.7;font-size:15px;">${escapeHtml(data.executiveSummary)}</p>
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
              <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
                This email was automatically generated by <strong>BrieflyAI</strong> after your meeting was processed.<br/>
                You are receiving this because you are a member of the <em>${escapeHtml(data.projectName)}</em> project.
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
  async sendMeetingSummaryEmail(
    projectId: string,
    data: MeetingSummaryEmailData
  ): Promise<void> {
    try {
      const transporter = this.createTransporter();
      if (!transporter) {
        logger.warn(
          '[Email] SMTP credentials not configured (SMTP_HOST / SMTP_USER / SMTP_PASS). Skipping meeting summary email.'
        );
        return;
      }

      const recipients = await this.getProjectRecipients(projectId);
      if (recipients.length === 0) {
        logger.info('[Email] No project members found – skipping email notification', {
          projectId,
          meetingId: data.meetingId,
        });
        return;
      }

      const htmlBody = this.buildHtmlBody(data);
      const fromAddress =
        process.env.SMTP_FROM ||
        `"BrieflyAI" <${process.env.SMTP_USER}>`;

      await transporter.sendMail({
        from: fromAddress,
        to: recipients,             // nodemailer accepts string[] for bulk sending
        subject: `Meeting Summary – ${data.projectName}`,
        html: htmlBody,
      });

      logger.info('[Email] ✅ Meeting summary email delivered', {
        meetingId: data.meetingId,
        projectId,
        recipientCount: recipients.length,
      });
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
