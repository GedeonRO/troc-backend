import { Router } from 'express';
import {
  getBalance,
  getTransactionHistory,
  purchaseCredits,
  spendCredits,
  refundCredits,
  getCreditPackages,
  getCreditStats,
  transferCredits,
  purchaseCreditsValidation
} from '@controllers/creditController';

const router = Router();

// Routes pour la gestion des crédits
router.get('/balance', getBalance);
router.get('/history', getTransactionHistory);
router.get('/packages', getCreditPackages);
router.get('/stats', getCreditStats);

// Opérations sur les crédits
router.post('/purchase', purchaseCreditsValidation, purchaseCredits);
router.post('/spend', spendCredits);
router.post('/refund', refundCredits);
router.post('/transfer', transferCredits);

export default router;