import { Router } from 'express';
import { getCycleSummary, getNextPeriod } from '../controllers/predictionController.js';

const router = Router();
router.get('/next-period', getNextPeriod);
router.get('/cycle-summary', getCycleSummary);
export default router;
