import { Router } from 'express';
import { handleRecallWebhook } from '../controllers/webhook.controller';

const router = Router();

// Recall.ai webhook endpoint (no auth - uses signature verification)
router.post('/recall', handleRecallWebhook);

export default router;
