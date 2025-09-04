import { Router } from 'express';
import {
  getMyProfile,
  getProfile,
  updateProfile,
  getProfiles,
  getUserProducts,
  getUserRatings,
  deleteProfile,
  getProfileStats,
  updateProfileValidation
} from '../controllers/profileController';
import { resourceOwnerMiddleware } from '@middleware/auth';

const router = Router();

// Routes pour le profil personnel
router.get('/me', getMyProfile);
router.patch('/me', updateProfileValidation, updateProfile);
router.delete('/me', deleteProfile);
router.get('/me/stats', getProfileStats);

// Routes pour les profils publics
router.get('/', getProfiles);
router.get('/:id', getProfile);
router.get('/:id/products', getUserProducts);
router.get('/:id/ratings', getUserRatings);

export default router;