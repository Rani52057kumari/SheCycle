import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import PeriodRecord from '../models/PeriodRecord.js';
import Notification from '../models/Notification.js';
import UserSettings from '../models/UserSettings.js';
import ChatHistory from '../models/ChatHistory.js';
import { acquirePeriodMutationLock } from './periodController.js';

export async function deleteAccount(req, res) {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await User.findById(req.user.id).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: 'Password confirmation failed.' });
  const releaseLock = await acquirePeriodMutationLock(user._id);
  try {
  // Delete children first, then the user last. If any step fails, the account
  // remains available so the same idempotent cleanup can be retried.
  await PeriodRecord.deleteMany({ userId: user._id });
  await Notification.deleteMany({ userId: user._id });
  await UserSettings.deleteOne({ userId: user._id });
  await ChatHistory.deleteOne({ userId: user._id });
  await User.deleteOne({ _id: user._id });
  } finally {
    await releaseLock();
  }
  res.clearCookie('shecycle_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
  res.json({ success: true });
}
