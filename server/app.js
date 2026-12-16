import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/authRoutes.js';
import periodRoutes from './routes/periodRoutes.js';
import predictionRoutes from './routes/predictionRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import { requireAuth } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp() {
  const app = express();
  const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: allowedOrigin, credentials: true }));
  app.use(express.json({ limit: '20kb', strict: true }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    if (!unsafeMethods.has(req.method)) return next();
    const origin = req.get('origin');
    const fetchSite = req.get('sec-fetch-site');
    if (req.cookies?.shecycle_token && origin && origin !== allowedOrigin) {
      return res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
    }
    if (req.cookies?.shecycle_token && fetchSite === 'cross-site') {
      return res.status(403).json({ success: false, message: 'Cross-site changes are not allowed.' });
    }
    next();
  });
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 150, standardHeaders: 'draft-8', legacyHeaders: false }));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, service: 'SheCycle API', status: 'ok' });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/periods', requireAuth, periodRoutes);
  app.use('/api/predictions', requireAuth, predictionRoutes);
  app.use('/api/notifications', requireAuth, notificationRoutes);
  app.use('/api/settings', requireAuth, settingsRoutes);
  app.use('/api/chatbot', requireAuth, chatbotRoutes);
  app.use('/api/account', requireAuth, accountRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
