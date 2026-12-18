import { Router } from 'express';
import { currentUser, loginUser, registerUser } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await Session.updateOne({ _id: req.sessionRecord._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  res.json({ success: true, data: null, message: 'Signed out', error: null });
}));
router.post('/logout-all', requireAuth, asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, data: null, message: 'Signed out on all devices', error: null });
}));
router.get('/me', requireAuth, currentUser);

export default router;
