import { Router } from 'express';
import { deleteNotification, listNotifications, markNotificationRead } from '../controllers/notificationController.js';

const router = Router();
router.get('/', listNotifications);
router.put('/:id/read', markNotificationRead);
router.delete('/:id', deleteNotification);
export default router;
