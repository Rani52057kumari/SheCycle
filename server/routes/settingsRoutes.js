import { Router } from 'express';
import { getPushKey, getSettings, removePushSubscription, savePushSubscription, updateSettings } from '../controllers/settingsController.js';

const router = Router();
router.get('/', getSettings);
router.put('/', updateSettings);
router.get('/push-key', getPushKey);
router.post('/push-subscription', savePushSubscription);
router.delete('/push-subscription', removePushSubscription);
export default router;
