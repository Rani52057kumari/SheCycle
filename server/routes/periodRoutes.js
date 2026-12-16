import { Router } from 'express';
import { createPeriod, deletePeriod, getPeriod, listPeriods, updatePeriod } from '../controllers/periodController.js';

const router = Router();
router.get('/', listPeriods);
router.post('/', createPeriod);
router.get('/:id', getPeriod);
router.put('/:id', updatePeriod);
router.delete('/:id', deletePeriod);
export default router;
