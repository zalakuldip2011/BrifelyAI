import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getDecisions,
  getDecision,
  updateDecision,
  deleteDecision,
  exportDecisions,
} from '../controllers/decision.controller';

const router = Router();

router.use(protect);

router.get('/', getDecisions);
router.get('/export', exportDecisions);
router.get('/:id', getDecision);
router.put('/:id', updateDecision);
router.delete('/:id', deleteDecision);

export default router;
