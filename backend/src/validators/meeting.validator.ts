import { z } from 'zod';

// ── Meeting context sub-schema ───────────────────────────────────────────────
const meetingContextSchema = z.object({
  agenda: z.array(z.string().min(1).max(500)).max(20).optional(),
  expectedOutcome: z.string().max(1000).optional(),
  participantsContext: z.record(z.string().max(200)).optional(),
}).optional();

export const createBotSchema = z.object({
  body: z.object({
    meetingUrl: z.string().transform(v => /^https?:\/\//i.test(v) ? v : `https://${v}`).pipe(z.string().url('Invalid meeting URL')),
    projectId: z.string().uuid('Invalid project ID'),
    title: z.string().min(1).max(200).optional(),
    scheduledAt: z.string().datetime().optional(),
    meetingContext: meetingContextSchema,
  }),
});

export const createIndividualBotSchema = z.object({
  body: z.object({
    meetingUrl: z.string().transform(v => /^https?:\/\//i.test(v) ? v : `https://${v}`).pipe(z.string().url('Invalid meeting URL')),
    title: z.string().min(1).max(200).optional(),
    scheduledAt: z.string().datetime().optional(),
    meetingContext: meetingContextSchema,
  }),
});

export const getMeetingsSchema = z.object({
  query: z.object({
    projectId: z.string().uuid().optional(),
    meetingType: z.enum(['PROJECT', 'INDIVIDUAL']).optional(),
    limit: z.string().regex(/^\d+$/).optional(),
  }),
});

export const meetingIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid meeting ID'),
  }),
});

export const updateMeetingSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid meeting ID'),
  }),
  body: z.object({
    title: z.string().min(1).max(200).optional(),
    meetingContext: meetingContextSchema,
  }),
});

export const scheduleMeetingSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200).optional(),
    meetingUrl: z.string().transform(v => /^https?:\/\//i.test(v) ? v : `https://${v}`).pipe(z.string().url('Invalid meeting URL')),
    scheduledTime: z.string().datetime('Invalid datetime format — use ISO 8601'),
    projectId: z.string().uuid('Invalid project ID').optional(),
  }),
});

// Schema for validating AI processing output
export const aiProcessingOutputSchema = z.object({
  summary: z.string().min(1),
  key_points: z.array(z.string()),
  action_items: z.array(z.object({
    task: z.string().min(1),
    owner: z.string().nullable().optional(),
    priority: z.enum(['high', 'medium', 'low']).optional().default('medium'),
  })),
  decisions: z.array(z.string()),
  risks: z.array(z.string()).optional().default([]),
  sentiment: z.enum(['positive', 'neutral', 'negative']).optional().default('neutral'),
});

export type CreateBotInput = z.infer<typeof createBotSchema>['body'];
export type CreateIndividualBotInput = z.infer<typeof createIndividualBotSchema>['body'];
export type GetMeetingsInput = z.infer<typeof getMeetingsSchema>['query'];
export type MeetingIdInput = z.infer<typeof meetingIdSchema>['params'];
export type UpdateMeetingInput = z.infer<typeof updateMeetingSchema>['body'];
export type ScheduleMeetingInput = z.infer<typeof scheduleMeetingSchema>['body'];
export type AIProcessingOutput = z.infer<typeof aiProcessingOutputSchema>;
