import { Router } from 'express';
import {
  createProductRequest,
  getProductRequests,
  getProductRequest,
  getMyProductRequests,
  updateProductRequest,
  deleteProductRequest,
  fulfillProductRequest,
  searchProductRequests,
  getProductRequestStats,
  createProductRequestValidation,
  updateProductRequestValidation
} from '@controllers/productRequestController';
import { resourceOwnerMiddleware } from '@middleware/auth';

const router = Router();

// Routes publiques
router.get('/', getProductRequests);
router.get('/stats', getProductRequestStats);
router.post('/search', searchProductRequests);
router.get('/:id', getProductRequest);

// Routes protégées
router.post('/', createProductRequestValidation, createProductRequest);
router.get('/me/requests', getMyProductRequests);

// Routes avec vérification de propriété
router.patch('/:id', updateProductRequestValidation, resourceOwnerMiddleware('id', 'product_requests'), updateProductRequest);
router.delete('/:id', resourceOwnerMiddleware('id', 'product_requests'), deleteProductRequest);
router.patch('/:id/fulfill', resourceOwnerMiddleware('id', 'product_requests'), fulfillProductRequest);

export default router;