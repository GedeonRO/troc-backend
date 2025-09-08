import { Router } from 'express';
import {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  toggleFavorite,
  getFavorites,
  searchProducts,
  getCategories,
  createProductValidation,
  updateProductValidation
} from '../controllers/productController';
import { resourceOwnerMiddleware, optionalAuthMiddleware, authMiddleware } from '../middleware/auth';

const router = Router();

// Routes publiques (avec auth optionnelle pour is_favorited)
router.get('/', optionalAuthMiddleware, getProducts);
router.get('/categories', getCategories);
router.post('/search', optionalAuthMiddleware, searchProducts);
router.get('/:id', optionalAuthMiddleware, getProduct);

// Routes protégées
router.post('/', authMiddleware , createProductValidation, createProduct);
router.patch('/:id', updateProductValidation, resourceOwnerMiddleware('id', 'products'), updateProduct);
router.delete('/:id', resourceOwnerMiddleware('id', 'products'), deleteProduct);

// Routes pour les favoris
router.post('/:id/favorite', toggleFavorite);
router.get('/favorites/me', getFavorites);

export default router;