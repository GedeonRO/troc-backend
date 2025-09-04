import { Router } from 'express';

const router = Router();

// Placeholder pour les routes de webhooks
// Ces routes seront implémentées plus tard
router.post('/payment-callback', (req, res) => {
  res.json({ message: 'Payment webhook - Coming soon' });
});

export default router;