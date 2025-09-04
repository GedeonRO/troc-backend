import { Router } from 'express';
import {
  signup,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyEmail,
  getCurrentUser,
  signupValidation,
  loginValidation
} from '../controllers/authController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// Routes publiques d'authentification
router.post('/signup', signupValidation, signup);
router.post('/login', loginValidation, login);
router.post('/logout', logout);
router.post('/refresh', refreshToken);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/verify-email', verifyEmail);

// Routes protégées
router.get('/me', authMiddleware, getCurrentUser);

export default router;