import UserSettings from '../models/UserSettings.js';
import ChatHistory from '../models/ChatHistory.js';

function publicSettings(settings) {
  return {
    userId: settings.userId,
    reminderEnabled: settings.reminderEnabled,
    reminderDaysBefore: settings.reminderDaysBefore,
    browserNotificationEnabled: settings.browserNotificationEnabled,
    chatbotHistoryEnabled: settings.chatbotHistoryEnabled,
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  };
}

export async function getSettings(req, res) {
  const settings = await UserSettings.findOneAndUpdate({ userId: req.user.id }, { $setOnInsert: { userId: req.user.id } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  res.json({ success: true, settings: publicSettings(settings) });
}

export async function updateSettings(req, res) {
  const body = req.body || {};
  const allowed = ['reminderEnabled', 'reminderDaysBefore', 'browserNotificationEnabled', 'chatbotHistoryEnabled'];
  if (Object.keys(body).some((key) => !allowed.includes(key))) return res.status(400).json({ success: false, message: 'Request contains unsupported settings.' });
  const update = {};
  for (const key of allowed) if (Object.hasOwn(body, key)) update[key] = body[key];
  if (Object.keys(update).some((key) => key !== 'reminderDaysBefore' && typeof update[key] !== 'boolean')) return res.status(400).json({ success: false, message: 'Settings must use valid boolean values.' });
  if (Object.hasOwn(update, 'reminderDaysBefore') && (!Number.isInteger(update.reminderDaysBefore) || update.reminderDaysBefore < 1 || update.reminderDaysBefore > 14)) return res.status(400).json({ success: false, message: 'Reminder lead time must be between 1 and 14 days.' });
  const settings = await UserSettings.findOneAndUpdate({ userId: req.user.id }, { $set: update, $setOnInsert: { userId: req.user.id } }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true });
  if (update.chatbotHistoryEnabled === false) await ChatHistory.deleteOne({ userId: req.user.id });
  res.json({ success: true, settings: publicSettings(settings) });
}

export async function getPushKey(_req, res) {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return res.status(503).json({ success: false, message: 'Web Push is not configured on this server.' });
  res.json({ success: true, publicKey: process.env.VAPID_PUBLIC_KEY });
}

export async function savePushSubscription(req, res) {
  const subscription = req.body?.subscription;
  let endpoint;
  try { endpoint = new URL(subscription?.endpoint); } catch { endpoint = null; }
  const host = endpoint?.hostname || '';
  const knownPushService = host === 'fcm.googleapis.com'
    || host.endsWith('.fcm.googleapis.com')
    || host === 'push.services.mozilla.com'
    || host.endsWith('.push.services.mozilla.com')
    || host === 'web.push.apple.com';
  if (!subscription || endpoint?.protocol !== 'https:' || !knownPushService || endpoint.href.length > 2048 || typeof subscription.keys?.p256dh !== 'string' || subscription.keys.p256dh.length > 200 || typeof subscription.keys?.auth !== 'string' || subscription.keys.auth.length > 100) {
    return res.status(400).json({ success: false, message: 'The browser push subscription is invalid.' });
  }
  await UserSettings.updateOne({ userId: req.user.id }, { $addToSet: { pushSubscriptions: subscription } }, { upsert: true });
  res.status(201).json({ success: true });
}

export async function removePushSubscription(req, res) {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
  if (!endpoint || endpoint.length > 2048) return res.status(400).json({ success: false, message: 'The browser push endpoint is invalid.' });
  await UserSettings.updateOne({ userId: req.user.id }, { $pull: { pushSubscriptions: { endpoint } } });
  res.json({ success: true });
}
