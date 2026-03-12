import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getStats,
  getActionStats,
  getMeetingTrends,
  getSpeakerAnalytics,
  getProjectStats,
} from '../controllers/dashboard.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// Dashboard stats
router.get('/stats', getStats);
router.get('/actions/stats', getActionStats);
router.get('/trends/meetings', getMeetingTrends);
router.get('/analytics/speakers', getSpeakerAnalytics);
router.get('/project/:projectId/stats', getProjectStats);

export default router;
