import { Request, Response } from 'express';
import { supabaseAdmin } from '@config/database';
import { logger } from '@config/logger';
import { asyncHandler, ValidationError, NotFoundError } from '@middleware/errorHandler';
import { body, validationResult } from 'express-validator';
import { AuthenticatedRequest } from '@middleware/auth';

// Validation rules pour les crédits
export const purchaseCreditsValidation = [
  body('amount').isInt({ min: 1 }).withMessage('Le montant doit être un nombre entier positif'),
  body('payment_method').isIn(['orange_money', 'mtn_money', 'wave', 'moov_money', 'visa', 'mastercard']).withMessage('Méthode de paiement invalide')
];

// Packages de crédits prédéfinis
const creditPackages = {
  starter: { credits: 75, price: 1000, name: 'Starter' },
  standard: { credits: 150, price: 2000, name: 'Standard' },
  premium: { credits: 400, price: 5000, name: 'Premium' },
  pro: { credits: 850, price: 10000, name: 'Pro' }
};

// Récupérer le solde de crédits de l'utilisateur
export const getBalance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    throw new NotFoundError('Profil non trouvé');
  }

  res.json({
    success: true,
    data: {
      balance: profile.credits,
      user_id: userId
    }
  });
});

// Récupérer l'historique des transactions
export const getTransactionHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 20,
    type,
    start_date,
    end_date
  } = req.query;

  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('credit_transactions')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .range(offset, offset + Number(limit) - 1)
    .order('created_at', { ascending: false });

  // Appliquer les filtres
  if (type) {
    query = query.eq('type', type);
  }

  if (start_date) {
    query = query.gte('created_at', start_date);
  }

  if (end_date) {
    query = query.lte('created_at', end_date);
  }

  const { data: transactions, error, count } = await query;

  if (error) {
    throw new Error('Erreur lors de la récupération de l\'historique');
  }

  res.json({
    success: true,
    data: transactions,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total: count || 0,
      totalPages: Math.ceil((count || 0) / Number(limit))
    }
  });
});

// Acheter des crédits
export const purchaseCredits = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const userId = req.user.id;
  const { amount, payment_method, package_type } = req.body;

  let creditsToAdd = amount;
  let description = `Achat de ${amount} crédits`;

  // Si c'est un package prédéfini
  if (package_type && creditPackages[package_type as keyof typeof creditPackages]) {
    const packageInfo = creditPackages[package_type as keyof typeof creditPackages];
    creditsToAdd = packageInfo.credits;
    description = `Achat package ${packageInfo.name} - ${packageInfo.credits} crédits`;
  }

  // Ici, normalement, on intégrerait avec le système de paiement
  // Pour l'instant, on simule un paiement réussi
  const paymentTransactionId = `payment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Ajouter les crédits au compte
  const { error: creditError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: userId,
    p_amount: creditsToAdd,
    p_type: 'purchase',
    p_description: description,
    p_payment_transaction_id: paymentTransactionId,
    p_payment_method: payment_method
  });

  if (creditError) {
    logger.error('Credits purchase error:', creditError);
    throw new Error('Erreur lors de l\'ajout des crédits');
  }

  // Récupérer le nouveau solde
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  logger.info('Credits purchased', { 
    userId, 
    amount: creditsToAdd, 
    paymentMethod: payment_method,
    transactionId: paymentTransactionId
  });

  res.json({
    success: true,
    message: `${creditsToAdd} crédits ajoutés avec succès`,
    data: {
      credits_added: creditsToAdd,
      new_balance: profile?.credits || 0,
      transaction_id: paymentTransactionId
    }
  });
});

// Dépenser des crédits (pour accès contact, demandes, etc.)
export const spendCredits = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;
  const { amount, description, exchange_id } = req.body;

  if (!amount || amount <= 0) {
    throw new ValidationError('Le montant doit être positif');
  }

  if (!description) {
    throw new ValidationError('Description requise');
  }

  // Vérifier que l'utilisateur a assez de crédits
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  if (!profile || profile.credits < amount) {
    throw new ValidationError(`Crédits insuffisants. Requis: ${amount}, Disponible: ${profile?.credits || 0}`);
  }

  // Débiter les crédits
  const { error: creditError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: userId,
    p_amount: -amount,
    p_type: 'spend',
    p_description: description,
    p_exchange_id: exchange_id || null
  });

  if (creditError) {
    logger.error('Credits spending error:', creditError);
    throw new Error('Erreur lors du débit des crédits');
  }

  // Récupérer le nouveau solde
  const { data: updatedProfile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  logger.info('Credits spent', { 
    userId, 
    amount, 
    description,
    exchangeId: exchange_id
  });

  res.json({
    success: true,
    message: `${amount} crédits débités avec succès`,
    data: {
      credits_spent: amount,
      new_balance: updatedProfile?.credits || 0,
      description
    }
  });
});

// Rembourser des crédits (en cas d'annulation, etc.)
export const refundCredits = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;
  const { amount, description, original_transaction_id } = req.body;

  if (!amount || amount <= 0) {
    throw new ValidationError('Le montant doit être positif');
  }

  if (!description) {
    throw new ValidationError('Description requise');
  }

  // Ajouter les crédits remboursés
  const { error: creditError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: userId,
    p_amount: amount,
    p_type: 'refund',
    p_description: description
  });

  if (creditError) {
    logger.error('Credits refund error:', creditError);
    throw new Error('Erreur lors du remboursement des crédits');
  }

  // Récupérer le nouveau solde
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .single();

  logger.info('Credits refunded', { 
    userId, 
    amount, 
    description,
    originalTransactionId: original_transaction_id
  });

  res.json({
    success: true,
    message: `${amount} crédits remboursés avec succès`,
    data: {
      credits_refunded: amount,
      new_balance: profile?.credits || 0,
      description
    }
  });
});

// Récupérer les packages disponibles
export const getCreditPackages = asyncHandler(async (req: Request, res: Response) => {
  const packages = Object.entries(creditPackages).map(([key, value]) => ({
    id: key,
    ...value,
    credits_per_fcfa: value.credits / value.price
  }));

  res.json({
    success: true,
    data: packages
  });
});

// Statistiques des crédits pour l'utilisateur
export const getCreditStats = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user.id;

  // Récupérer les statistiques
  const [
    { data: currentBalance },
    { data: totalPurchased },
    { data: totalSpent },
    { data: recentTransactions }
  ] = await Promise.all([
    supabaseAdmin.from('profiles').select('credits').eq('id', userId).single(),
    supabaseAdmin.from('credit_transactions').select('amount').eq('user_id', userId).eq('type', 'purchase'),
    supabaseAdmin.from('credit_transactions').select('amount').eq('user_id', userId).eq('type', 'spend'),
    supabaseAdmin.from('credit_transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(5)
  ]);

  const totalPurchasedAmount = totalPurchased?.reduce((sum: number, t: any) => sum + t.amount, 0) || 0;
  const totalSpentAmount = Math.abs(totalSpent?.reduce((sum: number, t: any) => sum + t.amount, 0) || 0);

  res.json({
    success: true,
    data: {
      current_balance: currentBalance?.credits || 0,
      total_purchased: totalPurchasedAmount,
      total_spent: totalSpentAmount,
      recent_transactions: recentTransactions || []
    }
  });
});

// Transférer des crédits entre utilisateurs (fonctionnalité bonus)
export const transferCredits = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const fromUserId = req.user.id;
  const { to_user_id, amount, message } = req.body;

  if (!to_user_id || !amount) {
    throw new ValidationError('Destinataire et montant requis');
  }

  if (amount <= 0) {
    throw new ValidationError('Le montant doit être positif');
  }

  if (fromUserId === to_user_id) {
    throw new ValidationError('Impossible de se transférer des crédits à soi-même');
  }

  // Vérifier que le destinataire existe
  const { data: toUser } = await supabaseAdmin
    .from('profiles')
    .select('id, username')
    .eq('id', to_user_id)
    .single();

  if (!toUser) {
    throw new NotFoundError('Utilisateur destinataire non trouvé');
  }

  // Vérifier que l'expéditeur a assez de crédits
  const { data: fromProfile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', fromUserId)
    .single();

  if (!fromProfile || fromProfile.credits < amount) {
    throw new ValidationError(`Crédits insuffisants. Requis: ${amount}, Disponible: ${fromProfile?.credits || 0}`);
  }

  // Effectuer le transfert (débiter l'expéditeur)
  const { error: debitError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: fromUserId,
    p_amount: -amount,
    p_type: 'spend',
    p_description: `Transfert vers ${toUser.username}: ${message || 'Transfert de crédits'}`
  });

  if (debitError) {
    logger.error('Credit transfer debit error:', debitError);
    throw new Error('Erreur lors du débit des crédits');
  }

  // Créditer le destinataire
  const { error: creditError } = await supabaseAdmin.rpc('update_user_credits', {
    p_user_id: to_user_id,
    p_amount: amount,
    p_type: 'bonus',
    p_description: `Transfert reçu de ${req.user.email}: ${message || 'Transfert de crédits'}`
  });

  if (creditError) {
    logger.error('Credit transfer credit error:', creditError);
    // En cas d'erreur, rembourser l'expéditeur
    await supabaseAdmin.rpc('update_user_credits', {
      p_user_id: fromUserId,
      p_amount: amount,
      p_type: 'refund',
      p_description: 'Remboursement suite à erreur de transfert'
    });
    throw new Error('Erreur lors du crédit des crédits');
  }

  logger.info('Credits transferred', { 
    fromUserId, 
    toUserId: to_user_id, 
    amount, 
    message 
  });

  res.json({
    success: true,
    message: `${amount} crédits transférés avec succès à ${toUser.username}`,
    data: {
      amount,
      to_user: toUser.username,
      message: message || 'Transfert de crédits'
    }
  });
});