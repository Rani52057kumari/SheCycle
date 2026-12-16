import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { clearHistory, getHistory, sendMessage } from '../controllers/chatbotController.js';

const router = Router();
const chatLimiter = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false });
router.post('/message', chatLimiter, sendMessage);
router.get('/history', getHistory);
router.delete('/history', clearHistory);
export default router;
