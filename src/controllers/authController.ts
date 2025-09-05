import { Request, Response } from 'express';
import { supabase, supabaseAdmin } from '../config/database';

import { asyncHandler, ValidationError } from '../middleware/errorHandler';
import { body, validationResult } from 'express-validator';

// Validation rules
export const signupValidation = [
  body('email').isEmail().withMessage('Email invalide'),
  body('password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
  body('full_name').optional().isLength({ max: 100 }).withMessage('Le nom complet ne peut pas dépasser 100 caractères')
];

export const loginValidation = [
  body('email').optional().isEmail().withMessage('Email invalide'),
  body('phone').optional().isMobilePhone('any').withMessage('Téléphone invalide'),
  body('password').notEmpty().withMessage('Mot de passe requis'),
  // Au moins email ou phone doit être fourni
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error('Email ou téléphone requis');
    }
    return true;
  })
];

// Controller d'inscription
export const signup = asyncHandler(async (req: Request, res: Response) => {
  // Vérifier les erreurs de validation
  console.log('Signup request body:', req.body);
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const { email, password, full_name, displayName, phone } = req.body;
  
  // Utiliser displayName si full_name n'est pas fourni
  const userName = full_name || displayName;

 

  // Créer l'utilisateur avec Supabase Auth
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    phone,

    user_metadata: {
      full_name: userName,
    },
    email_confirm: true,
  });

  if (error) {
    console.error('Signup error:', error);
    throw new ValidationError(error.message);
  }

  console.info('New user registered', { 
    userId: data.user.id, 
    email: data.user.email,

  });

  res.status(201).json({
    success: true,
    message: 'Compte créé avec succès',
    user: {
      id: data.user.id,
      email: data.user.email,
    
    }
  });
});

// Controller de connexion
export const login = asyncHandler(async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(`Validation échouée: ${errors.array().map(e => e.msg).join(', ')}`);
  }

  const { email, phone, password } = req.body;

  // Connecter l'utilisateur (email ou téléphone)
  const loginPayload: any = { password };
  if (email) {
    loginPayload.email = email;
  } else if (phone) {
    loginPayload.phone = phone;
  }

  const { data, error } = await supabase.auth.signInWithPassword(loginPayload);
  

  if (error) {
    console.warn('Login attempt failed', { email, phone, error: error.message });
    throw new ValidationError('Identifiants incorrects');
  }

  // Récupérer le profil complet
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();

  console.info('User logged in', { 
    userId: data.user.id, 
    email: data.user.email 
  });

  res.json({
    success: true,
    message: 'Connexion réussie',
    user: {
      id: data.user.id,
      email: data.user.email,
      ...profile
    },
    tokens: {
      access_token: data.session?.access_token,
      refresh_token: data.session?.refresh_token,
      expires_at: data.session?.expires_at
    }
  });
});

// Controller de déconnexion
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error('Logout error:', error);
    throw new Error('Erreur lors de la déconnexion');
  }

  console.info('User logged out');

  res.json({
    success: true,
    message: 'Déconnexion réussie'
  });
});

// Controller pour rafraîchir le token
export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    throw new ValidationError('Refresh token requis');
  }

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token
  });

  if (error) {
    console.warn('Token refresh failed:', error);
    throw new ValidationError('Token de rafraîchissement invalide');
  }

  res.json({
    success: true,
    message: 'Token rafraîchi',
    tokens: {
      access_token: data.session?.access_token,
      refresh_token: data.session?.refresh_token,
      expires_at: data.session?.expires_at
    }
  });
});

// Controller pour la récupération de mot de passe
export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;

  if (!email) {
    throw new ValidationError('Email requis');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env['FRONTEND_URL']}/reset-password`
  });

  if (error) {
    console.error('Password reset error:', error);
    throw new Error('Erreur lors de l\'envoi de l\'email de récupération');
  }

  console.info('Password reset email sent', { email });

  res.json({
    success: true,
    message: 'Email de récupération envoyé'
  });
});

// Controller pour la réinitialisation de mot de passe
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { password, access_token, refresh_token } = req.body;

  if (!password || !access_token || !refresh_token) {
    throw new ValidationError('Paramètres manquants pour la réinitialisation');
  }

  // Définir la session avec les tokens fournis
  const { error: sessionError } = await supabase.auth.setSession({
    access_token,
    refresh_token
  });

  if (sessionError) {
    throw new ValidationError('Tokens invalides');
  }

  // Mettre à jour le mot de passe
  const { error } = await supabase.auth.updateUser({
    password
  });

  if (error) {
    console.error('Password reset error:', error);
    throw new Error('Erreur lors de la réinitialisation du mot de passe');
  }

  console.info('Password reset successful');

  res.json({
    success: true,
    message: 'Mot de passe mis à jour avec succès'
  });
});

// Controller pour vérifier l'email
export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const { token_hash, type } = req.body;

  if (!token_hash || type !== 'email') {
    throw new ValidationError('Paramètres de vérification invalides');
  }

  const { error } = await supabase.auth.verifyOtp({
    token_hash,
    type: 'email'
  });

  if (error) {
    console.error('Email verification error:', error);
    throw new ValidationError('Token de vérification invalide');
  }

  console.info('Email verified successfully');

  res.json({
    success: true,
    message: 'Email vérifié avec succès'
  });
});

// Controller pour obtenir l'utilisateur actuel
export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;

  // Récupérer le profil complet
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    throw new Error('Profil non trouvé');
  }

  res.json({
    success: true,
    user: {
      id: user.id,
      email: user.email,
      ...profile
    }
  });
});