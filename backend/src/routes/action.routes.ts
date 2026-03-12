import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getActions,
  getAction,
  updateAction,
  deleteAction,
  markComplete,
} from '../controllers/action.controller';

const router = Router();

router.use(protect);

router.get('/', getActions);
router.get('/:id', getAction);
router.put('/:id', updateAction);
router.delete('/:id', deleteAction);
router.post('/:id/complete', markComplete);

export default router;
