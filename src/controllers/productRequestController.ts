import { Request, Response } from 'express';
import { supabaseAdmin } from '@config/database';
import { logger } from '@config/logger';
import { asyncHandler, ValidationError, NotFoundError } from '@middleware/errorHandler';
import { body, validationResult } from 'express-validator';
import { AuthenticatedRequest } from '@middleware/auth';

// Validation rules pour les demandes de produits
export const createProductRequestValidation = [
  body('title').isLength({ min: 3, max: 200 }).withMessage('Le titre doit contenir entre 3 et 200 caractères'),
  body('description').isLength({ min: 10, max: 1000 }).withMessage('La description doit contenir entre 10 et 1000 caractères'),
  body('category').isIn(['electronics', 'clothing', 'home_garden', 'sports_leisure', 'books_media', 'vehicles', 'services', 'other']).withMessage('Catégorie invalide'),
  body('max_price').optional().isInt({ min: 0 }).withMessage('Le prix maximum doit être un nombre positif'),
  body('urgency').isIn(['low', 'medium', 'high']).withMessage('Niveau d\'urgence invalide'),
  body('exchange_offer').isLength({ min: 3, max: 200 }).withMessage('L\'offre d\'échange doit contenir entre 3 et 200 caractères'),
  body('exchange_description').optional().isLength({ max: 500 }).withMessage('La description d\'échange ne peut pas dépasser 500 caractères')
];

export const updateProductRequestValidation = [
  body('title').optional().isLength({ min: 3, max: 200 }).withMessage('Le titre doit contenir entre 3 et 200 caractères'),
  body('description').optional().isLength({ min: 10, max: 1000 }).withMessage('La description doit contenir entre 10 et 1000 caractères'),
  body('max_price').optional().isInt({ min: 0 }).withMessage('Le prix maximum doit être un nombre positif'),
  body('urgency').optional().isIn(['low', 'medium', 'high']).withMessage('Niveau d\'urgence invalide'),
  body('status').optional().isIn(['active', 'fulfilled', 'expired', 'cancelled']).withMessage('Statut invalide')
];

// Coûts en crédits selon l'urgence
const creditCosts = {
  low: 5,
  medium: 10,
  high: 20
};

// Créer une nouvelle demande de produit
export const createProductRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const userId = req.user.id;
  const {
    title,
    description,
    category,
    max_price,
    urgency = 'medium',
    exchange_offer,
    exchange_description
  } = req.body;

  const credits_spent = creditCosts[urgency as keyof typeof creditCosts];

  // Vérifier que l'utilisateur a assez de crédits
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  if (!profile || profile.credits < credits_spent) {
    throw new ValidationError(`Crédits insuffisants. Requis: ${credits_spent}, Disponible: ${profile?.credits || 0}`);
  }

  // Créer la demande de produit
  const { data: productRequest, error: requestError } = await supabaseAdmin
    .from('product_requests')
    .insert({
      user_id: userId,
      title,
      description,
      category,
      max_price,
      urgency,
      exchange_offer,
      exchange_description,
      credits_spent,
      status: 'active'
    })
    .select()
    .single();

  if (requestError) {
    logger.error('Product request creation error:', requestError);
    throw new Error('Erreur lors de la création de la demande');
  }

  // Débiter les crédits
  const { error: creditError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: userId,
    p_amount: -credits_spent,
    p_type: 'spend',
    p_description: `Demande de produit: ${title}`
  });

  if (creditError) {
    logger.error('Credits deduction error:', creditError);
    // Supprimer la demande créée en cas d'erreur de crédit
    await supabaseAdmin.from('product_requests').delete().eq('id', productRequest.id);
    throw new Error('Erreur lors du débit des crédits');
  }

  logger.info('Product request created', { 
    requestId: productRequest.id, 
    userId, 
    title, 
    creditsSpent: credits_spent 
  });

  res.status(201).json({
    success: true,
    message: 'Demande créée avec succès',
    data: productRequest
  });
});

// Récupérer toutes les demandes actives avec pagination et filtres
export const getProductRequests = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 20,
    category,
    urgency,
    max_price,
    user_id,
    status = 'active'
  } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('product_requests')
    .select(`
      id,
      title,
      description,
      category,
      max_price,
      urgency,
      exchange_offer,
      exchange_description,
      credits_spent,
      status,
      expires_at,
      created_at,
      user:profiles!product_requests_user_id_fkey(
        id,
        username,
        full_name,
        avatar_url,
        rating,
        is_verified
      )
    `, { count: 'exact' })
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  // Appliquer les filtres
  if (status) {
    query = query.eq('status', status);
  }

  if (category) {
    query = query.eq('category', category);
  }

  if (urgency) {
    query = query.eq('urgency', urgency);
  }

  if (max_price) {
    query = query.lte('max_price', Number(max_price));
  }

  if (user_id) {
    query = query.eq('user_id', user_id);
  }

  const { data: requests, error, count } = await query;

  if (error) {
    logger.error('Product requests fetch error:', error);
    throw new Error('Erreur lors de la récupération des demandes');
  }

  res.json({
    success: true,
    data: requests,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Récupérer une demande spécifique
export const getProductRequest = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const { data: request, error } = await supabaseAdmin
    .from('product_requests')
    .select(`
      *,
      user:profiles!product_requests_user_id_fkey(
        id,
        username,
        full_name,
        avatar_url,
        rating,
        total_exchanges,
        is_verified
      )
    `)
    .eq('id', id)
    .single();

  if (error || !request) {
    throw new NotFoundError('Demande non trouvée');
  }

  res.json({
    success: true,
    data: request
  });
});

// Récupérer les demandes de l'utilisateur connecté
export const getMyProductRequests = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 20,
    status
  } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('product_requests')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data: requests, error, count } = await query;

  if (error) {
    throw new Error('Erreur lors de la récupération de vos demandes');
  }

  res.json({
    success: true,
    data: requests,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Mettre à jour une demande
export const updateProductRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const { id } = req.params;
  const userId = req.user.id;
  const updateData = { ...req.body, updated_at: new Date().toISOString() };

  // Vérifier que l'utilisateur est propriétaire de la demande
  const { data: existingRequest } = await supabaseAdmin
    .from('product_requests')
    .select('user_id')
    .eq('id', id)
    .single();

  if (!existingRequest || existingRequest.user_id !== userId) {
    throw new ValidationError('Vous ne pouvez modifier que vos propres demandes');
  }

  const { data: request, error } = await supabaseAdmin
    .from('product_requests')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    logger.error('Product request update error:', error);
    throw new Error('Erreur lors de la mise à jour de la demande');
  }

  logger.info('Product request updated', { requestId: id, userId });

  res.json({
    success: true,
    message: 'Demande mise à jour avec succès',
    data: request
  });
});

// Supprimer/Annuler une demande
export const deleteProductRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Vérifier que l'utilisateur est propriétaire de la demande
  const { data: existingRequest } = await supabaseAdmin
    .from('product_requests')
    .select('user_id, status')
    .eq('id', id)
    .single();

  if (!existingRequest || existingRequest.user_id !== userId) {
    throw new ValidationError('Vous ne pouvez supprimer que vos propres demandes');
  }

  if (existingRequest.status === 'fulfilled') {
    throw new ValidationError('Impossible de supprimer une demande déjà satisfaite');
  }

  // Marquer comme annulée plutôt que supprimer
  const { error } = await supabaseAdmin
    .from('product_requests')
    .update({ 
      status: 'cancelled',
      updated_at: new Date().toISOString()
    })
    .eq('id', id);

  if (error) {
    logger.error('Product request deletion error:', error);
    throw new Error('Erreur lors de la suppression de la demande');
  }

  logger.info('Product request cancelled', { requestId: id, userId });

  res.json({
    success: true,
    message: 'Demande annulée avec succès'
  });
});

// Marquer une demande comme satisfaite
export const fulfillProductRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Vérifier que l'utilisateur est propriétaire de la demande
  const { data: existingRequest } = await supabaseAdmin
    .from('product_requests')
    .select('user_id, status')
    .eq('id', id)
    .single();

  if (!existingRequest || existingRequest.user_id !== userId) {
    throw new ValidationError('Vous ne pouvez marquer comme satisfaite que vos propres demandes');
  }

  if (existingRequest.status !== 'active') {
    throw new ValidationError('Seules les demandes actives peuvent être marquées comme satisfaites');
  }

  const { data: request, error } = await supabaseAdmin
    .from('product_requests')
    .update({ 
      status: 'fulfilled',
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    logger.error('Product request fulfillment error:', error);
    throw new Error('Erreur lors de la satisfaction de la demande');
  }

  logger.info('Product request fulfilled', { requestId: id, userId });

  res.json({
    success: true,
    message: 'Demande marquée comme satisfaite',
    data: request
  });
});

// Rechercher des demandes
export const searchProductRequests = asyncHandler(async (req: Request, res: Response) => {
  const {
    query: searchQuery,
    category,
    urgency,
    max_price,
    page = 1,
    limit = 20
  } = req.body;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('product_requests')
    .select(`
      id,
      title,
      description,
      category,
      max_price,
      urgency,
      exchange_offer,
      exchange_description,
      created_at,
      user:profiles!product_requests_user_id_fkey(
        id,
        username,
        full_name,
        avatar_url,
        rating
      )
    `, { count: 'exact' })
    .eq('status', 'active')
    .range(offset, offset + Number(limit) - 1)
    .order('urgency', { ascending: false }); // Urgent en premier

  // Appliquer les filtres
  if (searchQuery) {
    query = query.textSearch('title', searchQuery, {
      type: 'websearch',
      config: 'french'
    });
  }

  if (category) {
    query = query.eq('category', category);
  }

  if (urgency) {
    query = query.eq('urgency', urgency);
  }

  if (max_price) {
    query = query.lte('max_price', Number(max_price));
  }

  const { data: requests, error, count } = await query;

  if (error) {
    logger.error('Product requests search error:', error);
    throw new Error('Erreur lors de la recherche');
  }

  res.json({
    success: true,
    data: requests || [],
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Statistiques des demandes
export const getProductRequestStats = asyncHandler(async (req: Request, res: Response) => {
  const [
    { count: totalActive },
    { count: totalFulfilled },
    { count: urgentCount }
  ] = await Promise.all([
    supabaseAdmin.from('product_requests').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    supabaseAdmin.from('product_requests').select('*', { count: 'exact', head: true }).eq('status', 'fulfilled'),
    supabaseAdmin.from('product_requests').select('*', { count: 'exact', head: true }).eq('status', 'active').eq('urgency', 'high')
  ]);

  // Compter par catégorie
  const { data: categoryData } = await supabaseAdmin
    .from('product_requests')
    .select('category')
    .eq('status', 'active');

  const categoryStats = categoryData?.reduce((acc: any, request: any) => {
    acc[request.category] = (acc[request.category] || 0) + 1;
    return acc;
  }, {}) || {};

  res.json({
    success: true,
    data: {
      total_active: totalActive || 0,
      total_fulfilled: totalFulfilled || 0,
      urgent_count: urgentCount || 0,
      categories: categoryStats
    }
  });
});