import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { register, login, currentUser, logout } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', requireAuth, currentUser);
router.post('/logout', requireAuth, logout);
export default router;
