import Notification from '../models/Notification.js';
import UserSettings from '../models/UserSettings.js';
import webpush from 'web-push';

export async function createNotification({ userId, title, message, notificationType, uniqueNotificationKey, scheduledDate = new Date() }) {
  try {
    const notification = await Notification.create({ userId, title, message, notificationType, uniqueNotificationKey, scheduledDate });
    void deliverPush(userId).catch((error) => console.error('Push delivery failed:', error.message));
    return notification;
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

async function deliverPush(userId) {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = 'mailto:admin@example.com' } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;
  const settings = await UserSettings.findOne({ userId });
  if (!settings?.browserNotificationEnabled || !settings.pushSubscriptions?.length) return;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  const payload = JSON.stringify({ title: 'SheCycle reminder', body: 'A private reminder is ready to view in SheCycle.', url: '/notifications' });
  const invalid = [];
  await Promise.all(settings.pushSubscriptions.map(async (subscription) => {
    try { await webpush.sendNotification(subscription, payload); }
    catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) invalid.push(subscription.endpoint);
      else console.warn('Push provider rejected a notification:', error.statusCode || error.message);
    }
  }));
  if (invalid.length) await UserSettings.updateOne({ userId }, { $pull: { pushSubscriptions: { endpoint: { $in: invalid } } } });
}
