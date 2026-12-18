import { verifyToken } from '../services/tokenService.js';
import { AppError } from '../utils/error.js';

import User from '../models/User.js';
import Session from '../models/Session.js';

export async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
  }

  try {
    req.user = verifyToken(token);
  } catch {
    return next(new AppError('Authentication token is invalid or expired', 401, 'INVALID_TOKEN'));
  }
  try {
    req.userRecord = await User.findById(req.user.id);
    if (!req.userRecord || req.userRecord.tokenVersion !== req.user.version) {
      return next(new AppError('Session expired', 401, 'INVALID_TOKEN'));
    }
    req.sessionRecord = await Session.findOne({
      _id: req.user.sessionId,
      user: req.user.id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!req.sessionRecord) {
      return next(new AppError('Session expired', 401, 'INVALID_TOKEN'));
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
