import { Router } from 'express';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createBotSchema,
  createIndividualBotSchema,
  getMeetingsSchema,
  meetingIdSchema,
  updateMeetingSchema,
  scheduleMeetingSchema,
} from '../validators/meeting.validator';
import {
  createBot,
  createIndividualBot,
  getBotStatus,
  getMeetings,
  getMeeting,
  updateMeeting,
  deleteMeeting,
  stopRecording,
  syncMeeting,
  fetchTranscript,
  scheduleMeeting,
  getScheduledMeetings,
  cancelScheduledMeeting,
} from '../controllers/meeting.controller';
import {
  processMeeting,
  getProcessingStatus,
} from '../controllers/processing.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// Create bot to join meeting (project-linked)
router.post('/bot', validate(createBotSchema), createBot);

// Create bot for individual meeting (not linked to any project)
router.post('/individual', validate(createIndividualBotSchema), createIndividualBot);

// Schedule a meeting for future bot join
router.post('/schedule', validate(scheduleMeetingSchema), scheduleMeeting);

// Get all scheduled meetings for the authenticated user
router.get('/scheduled', getScheduledMeetings);

// Get all meetings (optionally filtered by project)
router.get('/', validate(getMeetingsSchema), getMeetings);

// Get single meeting
router.get('/:id', validate(meetingIdSchema), getMeeting);

// Get bot status for a meeting
router.get('/:id/status', validate(meetingIdSchema), getBotStatus);

// Update meeting
router.patch('/:id', validate(updateMeetingSchema), updateMeeting);

// Delete meeting
router.delete('/:id', validate(meetingIdSchema), deleteMeeting);

// Cancel a scheduled meeting
router.delete('/:id/cancel', validate(meetingIdSchema), cancelScheduledMeeting);

// Stop recording
router.post('/:id/stop', validate(meetingIdSchema), stopRecording);

// Sync meeting status with Recall AI (manual polling)
router.post('/:id/sync', validate(meetingIdSchema), syncMeeting);

// Manually fetch transcript from Recall AI (fallback when webhooks don't work)
router.post('/:id/fetch-transcript', validate(meetingIdSchema), fetchTranscript);

// Process meeting with AI (manual trigger)
router.post('/:id/process', validate(meetingIdSchema), processMeeting);

// Get processing status
router.get('/:id/processing-status', validate(meetingIdSchema), getProcessingStatus);

export default router;
