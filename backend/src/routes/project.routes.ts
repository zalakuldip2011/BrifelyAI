import { Router } from 'express';
import { ProjectController } from '../controllers/project.controller';
import { askProjectAI, getProjectRAGStats } from '../controllers/projectMemory.controller';
import { validate } from '../middleware/validate';
import {
  createProjectSchema,
  updateProjectSchema,
  projectIdSchema,
} from '../validators/project.validator';
import { protect } from '../middleware/auth';
import { askAILimiter } from '../middleware/rateLimiter';

const router = Router();

// All routes require authentication
router.use(protect);

router.post(
  '/',
  validate(createProjectSchema),
  ProjectController.create
);

router.get('/', ProjectController.getAll);

router.get(
  '/:id',
  validate(projectIdSchema),
  ProjectController.getById
);

router.put(
  '/:id',
  validate(updateProjectSchema),
  ProjectController.update
);

router.delete(
  '/:id',
  validate(projectIdSchema),
  ProjectController.delete
);

router.get(
  '/:id/stats',
  validate(projectIdSchema),
  ProjectController.getStats
);

// ── RAG / Project Memory endpoints ──────────────────────
router.post('/:projectId/ask-ai', askAILimiter, askProjectAI as any);
router.get('/:projectId/ask-ai/stats', getProjectRAGStats as any);

export default router;
