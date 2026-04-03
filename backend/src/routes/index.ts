import { Router } from 'express';
import authRoutes from './auth.routes';
import projectRoutes from './project.routes';
import meetingRoutes from './meeting.routes';
import webhookRoutes from './webhook.routes';
import knowledgeRoutes from './knowledge.routes';
import dashboardRoutes from './dashboard.routes';
import actionRoutes from './action.routes';
import decisionRoutes from './decision.routes';
import invitationRoutes from './invitation.routes';

const router = Router();

// Root /api route
router.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'BrieflyAI API is running',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      projects: '/api/projects',
      meetings: '/api/meetings',
      webhooks: '/api/webhooks',
      actions: '/api/actions',
      decisions: '/api/decisions',
      dashboard: '/api/dashboard',
      knowledge: '/api/knowledge',
    },
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/projects', projectRoutes);
router.use('/meetings', meetingRoutes);
router.use('/webhooks', webhookRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/actions', actionRoutes);
router.use('/decisions', decisionRoutes);
router.use('/invitations', invitationRoutes);

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'BrieflyAI API is running',
    timestamp: new Date().toISOString(),
  });
});

export default router;
