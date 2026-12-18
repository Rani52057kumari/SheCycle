import UserSettings from '../models/UserSettings.js';
import ChatHistory from '../models/ChatHistory.js';

function publicSettings(settings) {
  return {
    userId: settings.userId,
    language: settings.language || 'en',
    reminderEnabled: settings.reminderEnabled,
    reminderDaysBefore: settings.reminderDaysBefore,
    upcomingPeriodReminders: settings.upcomingPeriodReminders !== false,
    expectedPeriodReminders: settings.expectedPeriodReminders !== false,
    latePeriodReminders: settings.latePeriodReminders !== false,
    customReminders: (settings.customReminders || []).slice(0, 20),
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
  const allowed = ['language', 'reminderEnabled', 'reminderDaysBefore', 'upcomingPeriodReminders', 'expectedPeriodReminders', 'latePeriodReminders', 'customReminders', 'browserNotificationEnabled', 'chatbotHistoryEnabled'];
  if (Object.keys(body).some((key) => !allowed.includes(key))) return res.status(400).json({ success: false, message: 'Request contains unsupported settings.' });
  const update = {};
  for (const key of allowed) if (Object.hasOwn(body, key)) update[key] = body[key];
  const booleanSettings = ['reminderEnabled', 'upcomingPeriodReminders', 'expectedPeriodReminders', 'latePeriodReminders', 'browserNotificationEnabled', 'chatbotHistoryEnabled'];
  if (booleanSettings.some((key) => Object.hasOwn(update, key) && typeof update[key] !== 'boolean')) return res.status(400).json({ success: false, message: 'Settings must use valid boolean values.' });
  if (Object.hasOwn(update, 'reminderDaysBefore') && (!Number.isInteger(update.reminderDaysBefore) || update.reminderDaysBefore < 1 || update.reminderDaysBefore > 14)) return res.status(400).json({ success: false, message: 'Reminder lead time must be between 1 and 14 days.' });
  if (Object.hasOwn(update, 'language') && !['en', 'hi'].includes(update.language)) return res.status(400).json({ success: false, message: 'Language must be en or hi.' });
  for (const key of ['upcomingPeriodReminders', 'expectedPeriodReminders', 'latePeriodReminders']) {
    if (Object.hasOwn(update, key) && typeof update[key] !== 'boolean') return res.status(400).json({ success: false, message: 'Notification preferences must use boolean values.' });
  }
  if (Object.hasOwn(update, 'customReminders')) {
    if (!Array.isArray(update.customReminders) || update.customReminders.length > 20) return res.status(400).json({ success: false, message: 'Custom reminders must be a list of up to 20 items.' });
    const seen = new Set();
    update.customReminders = update.customReminders.map((item) => {
      if (!item || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 120) throw Object.assign(new Error('Custom reminder title is invalid.'), { status: 400 });
      if (typeof item.message !== 'string' || !item.message.trim() || item.message.length > 500) throw Object.assign(new Error('Custom reminder message is invalid.'), { status: 400 });
      const date = new Date(item.date);
      if (!item.date || Number.isNaN(date.getTime())) throw Object.assign(new Error('Custom reminder date is invalid.'), { status: 400 });
      const key = `${date.toISOString().slice(0, 10)}:${item.title.trim()}`;
      if (seen.has(key)) throw Object.assign(new Error('Duplicate custom reminders are not allowed.'), { status: 400 });
      seen.add(key);
      return { title: item.title.trim(), message: item.message.trim(), date, enabled: item.enabled !== false };
    });
  }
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
