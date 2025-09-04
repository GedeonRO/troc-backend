import { Request, Response } from 'express';
import { supabaseAdmin } from '../config/database';

import { asyncHandler, ValidationError, NotFoundError } from '../middleware/errorHandler';
import { body, validationResult } from 'express-validator';
import { AuthenticatedRequest } from '../middleware/auth';

// Validation rules pour les produits
export const createProductValidation = [
  body('title').isLength({ min: 3, max: 200 }).withMessage('Le titre doit contenir entre 3 et 200 caractères'),
  body('description').isLength({ min: 10, max: 2000 }).withMessage('La description doit contenir entre 10 et 2000 caractères'),
  body('category').isIn(['electronics', 'clothing', 'home_garden', 'sports_leisure', 'books_media', 'vehicles', 'services', 'other']).withMessage('Catégorie invalide'),
  body('estimated_value').isInt({ min: 0 }).withMessage('La valeur estimée doit être un nombre positif'),
  body('condition').isIn(['new', 'very_good', 'good', 'acceptable']).withMessage('Condition invalide'),
  body('desired_product').optional().isLength({ max: 500 }).withMessage('Le produit désiré ne peut pas dépasser 500 caractères'),
  body('location').optional().isLength({ max: 100 }).withMessage('La localisation ne peut pas dépasser 100 caractères')
];

export const updateProductValidation = [
  body('title').optional().isLength({ min: 3, max: 200 }).withMessage('Le titre doit contenir entre 3 et 200 caractères'),
  body('description').optional().isLength({ min: 10, max: 2000 }).withMessage('La description doit contenir entre 10 et 2000 caractères'),
  body('category').optional().isIn(['electronics', 'clothing', 'home_garden', 'sports_leisure', 'books_media', 'vehicles', 'services', 'other']).withMessage('Catégorie invalide'),
  body('estimated_value').optional().isInt({ min: 0 }).withMessage('La valeur estimée doit être un nombre positif'),
  body('condition').optional().isIn(['new', 'very_good', 'good', 'acceptable']).withMessage('Condition invalide'),
  body('status').optional().isIn(['draft', 'available', 'negotiating', 'exchanged', 'withdrawn']).withMessage('Statut invalide')
];

// Créer un nouveau produit
export const createProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const userId = req.user.id;
  const {
    title,
    description,
    category,
    estimated_value,
    condition,
    location,
    desired_product,
    images = [],
    tags = [],
    status = 'available'
  } = req.body;

  const { data: product, error } = await supabaseAdmin
    .from('products')
    .insert({
      user_id: userId,
      title,
      description,
      category,
      estimated_value,
      condition,
      location,
      desired_product,
      images,
      tags,
      status,
      published_at: status === 'available' ? new Date().toISOString() : null
    })
    .select()
    .single();

  if (error) {
    console.error('Product creation error:', error);
    throw new Error('Erreur lors de la création du produit');
  }

  console.info('Product created', { productId: product.id, userId, title });

  res.status(201).json({
    success: true,
    message: 'Produit créé avec succès',
    data: product
  });
});

// Récupérer tous les produits avec filtres et pagination
export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 20,
    search,
    category,
    min_value,
    max_value,
    condition,
    location,
    status = 'available',
    user_id,
    featured_only = false,
    sort_by = 'created_at',
    sort_order = 'desc'
  } = req.query;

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
      desired_product,
      images,
      tags,
      views_count,
      favorites_count,
      is_featured,
      published_at,
      created_at,
      user:profiles!products_user_id_fkey(
        id,
        username,
        full_name,
        avatar_url,
        rating,
        is_verified
      )
    `, { count: 'exact' })
    .range(offset, offset + Number(limit) - 1);

  // Appliquer les filtres
  if (status) {
    query = query.eq('status', status);
  }

  if (search) {
    query = query.textSearch('title', String(search), {
      type: 'websearch',
      config: 'french'
    });
  }

  if (category) {
    query = query.eq('category', category);
  }

  if (min_value) {
    query = query.gte('estimated_value', Number(min_value));
  }

  if (max_value) {
    query = query.lte('estimated_value', Number(max_value));
  }

  if (condition) {
    query = query.eq('condition', condition);
  }

  if (location) {
    query = query.ilike('location', `%${location}%`);
  }

  if (user_id) {
    query = query.eq('user_id', user_id);
  }

  if (featured_only === 'true') {
    query = query.eq('is_featured', true);
  }

  // Tri
  const ascending = sort_order === 'asc';
  if (sort_by === 'price') {
    query = query.order('estimated_value', { ascending });
  } else if (sort_by === 'popularity') {
    query = query.order('views_count', { ascending: false });
  } else {
    query = query.order(sort_by as string, { ascending });
  }

  const { data: products, error, count } = await query;

  if (error) {
    console.error('Products fetch error:', error);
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

// Récupérer un produit par ID
export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const currentUser = (req as AuthenticatedRequest).user;

  const { data: product, error } = await supabaseAdmin
    .from('products')
    .select(`
      *,
      user:profiles!products_user_id_fkey(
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

  if (error || !product) {
    throw new NotFoundError('Produit non trouvé');
  }

  // Incrémenter le compteur de vues (si pas le propriétaire)
  if (currentUser && currentUser.id !== product.user_id) {
    await supabaseAdmin.rpc('increment_product_views', {
      p_product_id: id,
      p_user_id: currentUser.id
    });
  }

  // Vérifier si le produit est en favoris pour l'utilisateur connecté
  let isFavorited = false;
  if (currentUser) {
    const { data: favorite } = await supabaseAdmin
      .from('favorites')
      .select('id')
      .eq('user_id', currentUser.id)
      .eq('product_id', id)
      .single();
    
    isFavorited = !!favorite;
  }

  res.json({
    success: true,
    data: {
      ...product,
      is_favorited: isFavorited
    }
  });
});

// Mettre à jour un produit
export const updateProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const { id } = req.params;
  const userId = req.user.id;
  const updateData = { ...req.body, updated_at: new Date().toISOString() };

  // Vérifier que l'utilisateur est propriétaire du produit
  const { data: existingProduct } = await supabaseAdmin
    .from('products')
    .select('user_id')
    .eq('id', id)
    .single();

  if (!existingProduct || existingProduct.user_id !== userId) {
    throw new ValidationError('Vous ne pouvez modifier que vos propres produits');
  }

/*   // Si on passe de draft à available, définir published_at
  if (updateData.status === 'available' && existingProduct.status === 'draft') {
    updateData.published_at = new Date().toISOString();
  } */

  const { data: product, error } = await supabaseAdmin
    .from('products')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Product update error:', error);
    throw new Error('Erreur lors de la mise à jour du produit');
  }

  console.info('Product updated', { productId: id, userId });

  res.json({
    success: true,
    message: 'Produit mis à jour avec succès',
    data: product
  });
});

// Supprimer un produit
export const deleteProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Vérifier que l'utilisateur est propriétaire du produit
  const { data: existingProduct } = await supabaseAdmin
    .from('products')
    .select('user_id')
    .eq('id', id)
    .single();

  if (!existingProduct || existingProduct.user_id !== userId) {
    throw new ValidationError('Vous ne pouvez supprimer que vos propres produits');
  }

  const { error } = await supabaseAdmin
    .from('products')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Product deletion error:', error);
    throw new Error('Erreur lors de la suppression du produit');
  }

  console.info('Product deleted', { productId: id, userId });

  res.json({
    success: true,
    message: 'Produit supprimé avec succès'
  });
});

// Ajouter/retirer des favoris
export const toggleFavorite = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Vérifier si le produit existe
  const { data: product } = await supabaseAdmin
    .from('products')
    .select('id')
    .eq('id', id)
    .single();

  if (!product) {
    throw new NotFoundError('Produit non trouvé');
  }

  // Vérifier si déjà en favoris
  const { data: existingFavorite } = await supabaseAdmin
    .from('favorites')
    .select('id')
    .eq('user_id', userId)
    .eq('product_id', id)
    .single();

  if (existingFavorite) {
    // Retirer des favoris
    const { error } = await supabaseAdmin
      .from('favorites')
      .delete()
      .eq('id', existingFavorite.id);

    if (error) {
      throw new Error('Erreur lors de la suppression du favori');
    }

    res.json({
      success: true,
      message: 'Produit retiré des favoris',
      is_favorited: false
    });
  } else {
    // Ajouter aux favoris
    const { error } = await supabaseAdmin
      .from('favorites')
      .insert({
        user_id: userId,
        product_id: id
      });

    if (error) {
      throw new Error('Erreur lors de l\'ajout du favori');
    }

    res.json({
      success: true,
      message: 'Produit ajouté aux favoris',
      is_favorited: true
    });
  }
});

// Récupérer les favoris de l'utilisateur
export const getFavorites = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;
  const { page = 1, limit = 20 } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  const { data: favorites, error, count } = await supabaseAdmin
    .from('favorites')
    .select(`
      id,
      created_at,
      product:products(
        id,
        title,
        description,
        category,
        estimated_value,
        condition,
        status,
        images,
        views_count,
        favorites_count,
        created_at,
        user:profiles!products_user_id_fkey(
          id,
          username,
          full_name,
          avatar_url,
          rating
        )
      )
    `, { count: 'exact' })
    .eq('user_id', userId)
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Erreur lors de la récupération des favoris');
  }

  res.json({
    success: true,
    data: favorites,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Recherche avancée de produits
export const searchProducts = asyncHandler(async (req: Request, res: Response) => {
  const {
    query: searchQuery,
    category,
    min_value,
    max_value,
    condition,
    location,
    page = 1,
    limit = 20
  } = req.body;

  const { data: results, error } = await supabaseAdmin.rpc('search_products', {
    p_query: searchQuery || null,
    p_category: category || null,
    p_min_value: min_value ? Number(min_value) : null,
    p_max_value: max_value ? Number(max_value) : null,
    p_condition: condition || null,
    p_location: location || null,
    p_user_id: null,
    p_limit: Number(limit),
    p_offset: (Number(page) - 1) * Number(limit)
  });

  if (error) {
    console.error('Product search error:', error);
    throw new Error('Erreur lors de la recherche');
  }

  res.json({
    success: true,
    data: results || []
  });
});

// Récupérer les catégories avec compteurs
export const getCategories = asyncHandler(async (req: Request, res: Response) => {
  const { data: categories, error } = await supabaseAdmin
    .from('products')
    .select('category')
    .eq('status', 'available');

  if (error) {
    throw new Error('Erreur lors de la récupération des catégories');
  }

  // Compter les produits par catégorie
  const categoryCounts = categories.reduce((acc: any, product: any) => {
    acc[product.category] = (acc[product.category] || 0) + 1;
    return acc;
  }, {});

  const categoryList = [
    { value: 'electronics', label: 'Électronique', count: categoryCounts.electronics || 0 },
    { value: 'clothing', label: 'Vêtements', count: categoryCounts.clothing || 0 },
    { value: 'home_garden', label: 'Maison & Jardin', count: categoryCounts.home_garden || 0 },
    { value: 'sports_leisure', label: 'Sports & Loisirs', count: categoryCounts.sports_leisure || 0 },
    { value: 'books_media', label: 'Livres & Médias', count: categoryCounts.books_media || 0 },
    { value: 'vehicles', label: 'Véhicules', count: categoryCounts.vehicles || 0 },
    { value: 'services', label: 'Services', count: categoryCounts.services || 0 },
    { value: 'other', label: 'Autre', count: categoryCounts.other || 0 }
  ];

  res.json({
    success: true,
    data: categoryList
  });
});