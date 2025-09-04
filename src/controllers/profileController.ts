import { Request, Response } from 'express';
import { supabaseAdmin } from '../config/database';

import { asyncHandler, ValidationError, NotFoundError } from '../middleware/errorHandler';
import { body, validationResult } from 'express-validator';
import { AuthenticatedRequest } from '../middleware/auth';

// Validation rules pour la mise à jour du profil
export const updateProfileValidation = [
  body('username').optional().isLength({ min: 3, max: 30 }).withMessage('Le nom d\'utilisateur doit contenir entre 3 et 30 caractères'),
  body('full_name').optional().isLength({ max: 100 }).withMessage('Le nom complet ne peut pas dépasser 100 caractères'),
  body('phone').optional().isMobilePhone('any').withMessage('Numéro de téléphone invalide'),
  body('location').optional().isLength({ max: 100 }).withMessage('La localisation ne peut pas dépasser 100 caractères'),
  body('bio').optional().isLength({ max: 500 }).withMessage('La bio ne peut pas dépasser 500 caractères')
];

// Récupérer le profil de l'utilisateur connecté
export const getMyProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    throw new NotFoundError('Profil non trouvé');
  }

  res.json({
    success: true,
    data: profile
  });
});

// Récupérer un profil public par ID
export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select(`
      id,
      username,
      full_name,
      avatar_url,
      location,
      bio,
      rating,
      total_exchanges,
      is_verified,
      created_at,
      languages
    `)
    .eq('id', id)
    .single();

  if (error || !profile) {
    throw new NotFoundError('Profil non trouvé');
  }

  // Récupérer les statistiques supplémentaires
  const [
    { count: productsCount },
    { count: exchangesCount }
  ] = await Promise.all([
    supabaseAdmin.from('products').select('*', { count: 'exact', head: true }).eq('user_id', id),
    supabaseAdmin.from('exchanges').select('*', { count: 'exact', head: true }).or(`requester_id.eq.${id},owner_id.eq.${id}`)
  ]);

  res.json({
    success: true,
    data: {
      ...profile,
      stats: {
        products_count: productsCount || 0,
        exchanges_count: exchangesCount || 0
      }
    }
  });
});

// Mettre à jour le profil
export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const userId = req.user.id;
  const {
    username,
    full_name,
    phone,
    location,
    bio,
    avatar_url,
    languages
  } = req.body;

  // Vérifier si le nom d'utilisateur existe déjà (si changé)
  if (username) {
    const { data: existingUser } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .neq('id', userId)
      .single();

    if (existingUser) {
      throw new ValidationError('Ce nom d\'utilisateur est déjà pris');
    }
  }

  // Préparer les données à mettre à jour
  const updateData: any = {
    updated_at: new Date().toISOString()
  };

  if (username !== undefined) updateData.username = username;
  if (full_name !== undefined) updateData.full_name = full_name;
  if (phone !== undefined) updateData.phone = phone;
  if (location !== undefined) updateData.location = location;
  if (bio !== undefined) updateData.bio = bio;
  if (avatar_url !== undefined) updateData.avatar_url = avatar_url;
  if (languages !== undefined) updateData.languages = languages;

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .update(updateData)
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    console.error('Profile update error:', error);
    throw new Error('Erreur lors de la mise à jour du profil');
  }

  console.info('Profile updated', { userId, updatedFields: Object.keys(updateData) });

  res.json({
    success: true,
    message: 'Profil mis à jour avec succès',
    data: profile
  });
});

// Récupérer les profils avec pagination et filtres
export const getProfiles = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 10,
    search,
    location,
    verified_only = false
  } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('profiles')
    .select(`
      id,
      username,
      full_name,
      avatar_url,
      location,
      bio,
      rating,
      total_exchanges,
      is_verified,
      created_at
    `, { count: 'exact' })
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  // Appliquer les filtres
  if (search) {
    query = query.or(`username.ilike.%${search}%,full_name.ilike.%${search}%`);
  }

  if (location) {
    query = query.ilike('location', `%${location}%`);
  }

  if (verified_only === 'true') {
    query = query.eq('is_verified', true);
  }

  const { data: profiles, error, count } = await query;

  if (error) {
    throw new Error('Erreur lors de la récupération des profils');
  }

  res.json({
    success: true,
    data: profiles,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Récupérer les produits d'un utilisateur
export const getUserProducts = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { page = 1, limit = 10, status } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('products')
    .select(`
      id,
      title,
      description,
      category,
      estimated_value,
      condition,
      status,
      location,
      images,
      views_count,
      favorites_count,
      created_at
    `, { count: 'exact' })
    .eq('user_id', id)
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data: products, error, count } = await query;

  if (error) {
    throw new Error('Erreur lors de la récupération des produits');
  }

  res.json({
    success: true,
    data: products,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Récupérer les évaluations d'un utilisateur
export const getUserRatings = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  const { data: ratings, error, count } = await supabaseAdmin
    .from('ratings')
    .select(`
      id,
      rating,
      comment,
      is_anonymous,
      created_at,
      rater:profiles!ratings_rater_id_fkey(
        id,
        username,
        full_name,
        avatar_url
      )
    `, { count: 'exact' })
    .eq('rated_user_id', id)
    .eq('is_anonymous', false)
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Erreur lors de la récupération des évaluations');
  }

  res.json({
    success: true,
    data: ratings,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Supprimer le profil (désactivation)
export const deleteProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;

  // Au lieu de supprimer, on peut marquer comme désactivé
  const { error } = await supabaseAdmin
    .from('profiles')
    .update({ 
      is_active: false,
      updated_at: new Date().toISOString()
    })
    .eq('id', userId);

  if (error) {
    console.error('Profile deletion error:', error);
    throw new Error('Erreur lors de la suppression du profil');
  }

  console.info('Profile deleted/deactivated', { userId });

  res.json({
    success: true,
    message: 'Profil supprimé avec succès'
  });
});

// Récupérer les statistiques détaillées du profil
export const getProfileStats = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;

  const [
    { count: productsCount },
    { count: activeProductsCount },
    { count: exchangesCount },
    { count: completedExchangesCount },
    { count: messagesCount },
    { count: favoritesCount }
  ] = await Promise.all([
    supabaseAdmin.from('products').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    supabaseAdmin.from('products').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'available'),
    supabaseAdmin.from('exchanges').select('*', { count: 'exact', head: true }).or(`requester_id.eq.${userId},owner_id.eq.${userId}`),
    supabaseAdmin.from('exchanges').select('*', { count: 'exact', head: true }).or(`requester_id.eq.${userId},owner_id.eq.${userId}`).eq('status', 'completed'),
    supabaseAdmin.from('messages').select('*', { count: 'exact', head: true }).eq('sender_id', userId),
    supabaseAdmin.from('favorites').select('*', { count: 'exact', head: true }).eq('user_id', userId)
  ]);

  res.json({
    success: true,
    data: {
      products: {
        total: productsCount || 0,
        active: activeProductsCount || 0
      },
      exchanges: {
        total: exchangesCount || 0,
        completed: completedExchangesCount || 0
      },
      messages_sent: messagesCount || 0,
      favorites: favoritesCount || 0
    }
  });
});