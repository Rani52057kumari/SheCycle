import { Router } from 'express';
import { downloadPeriodReport, getCycleSummary, getNextPeriod } from '../controllers/predictionController.js';

const router = Router();
router.get('/next-period', getNextPeriod);
router.get('/cycle-summary', getCycleSummary);
router.get('/report/pdf', downloadPeriodReport);
export default router;
