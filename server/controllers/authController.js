import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import UserSettings from '../models/UserSettings.js';

const cookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    partitioned: isProduction,
    path: '/',
    maxAge: tokenLifetimeMs(process.env.JWT_EXPIRES_IN || '7d'),
  };
};

function tokenLifetimeMs(value) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return Number(match[1]) * unitMs;
}

function issueSession(user, res) {
  const token = jwt.sign({ sub: user.id, ver: user.tokenVersion || 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'shecycle-api',
    audience: 'shecycle-client',
  });
  res.cookie('shecycle_token', token, cookieOptions());
}

export async function register(req, res) {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (name.length < 2 || name.length > 80) return res.status(400).json({ success: false, message: 'Name must be between 2 and 80 characters.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  if (password.length < 10 || Buffer.byteLength(password, 'utf8') > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({ success: false, message: 'Password must be 10–72 bytes and include uppercase, lowercase, and a number.' });
  }
  if (await User.exists({ email })) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  await UserSettings.create({ userId: user._id });
  issueSession(user, res);
  res.status(201).json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
}

export async function login(req, res) {
  const body = req.body || {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: 'Email or password is incorrect.' });
  issueSession(user, res);
  res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
}

export async function currentUser(req, res) {
  res.json({ success: true, user: { id: req.user.id, name: req.user.name, email: req.user.email } });
}

export async function logout(req, res) {
  await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
  res.clearCookie('shecycle_token', { ...cookieOptions(), maxAge: undefined });
  res.json({ success: true });
}
