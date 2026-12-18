import { Router } from 'express';
import { currentUser, logoutUser, logoutAll, loginUser, registerUser } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/logout', requireAuth, logoutUser);
router.post('/logout-all', requireAuth, logoutAll);
router.get('/me', requireAuth, currentUser);

export default router;
