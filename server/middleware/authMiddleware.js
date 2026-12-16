import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.shecycle_token || req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'shecycle-api', audience: 'shecycle-client' });
    const user = await User.findById(payload.sub).select('_id name email +tokenVersion');
    if (!user) return res.status(401).json({ success: false, message: 'Your session is no longer valid.' });
    if (payload.ver !== (user.tokenVersion || 0)) return res.status(401).json({ success: false, message: 'Your session has ended. Please log in again.' });
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError || error instanceof jwt.NotBeforeError) {
      return res.status(401).json({ success: false, message: 'Please log in again.' });
    }
    next(error);
  }
}
