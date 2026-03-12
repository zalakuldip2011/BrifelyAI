import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  searchKnowledge,
  getProjectKnowledge,
  regenerateEmbeddings,
} from '../controllers/knowledge.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// Search across project knowledge base
router.get('/search', searchKnowledge);

// Get project knowledge summary
router.get('/project/:projectId', getProjectKnowledge);

// Regenerate embeddings for a project
router.post('/project/:projectId/regenerate', regenerateEmbeddings);

export default router;
