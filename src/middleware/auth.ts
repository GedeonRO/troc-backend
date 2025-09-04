import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/database';


// Interface pour l'utilisateur dans la requête
export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role?: string;
  };
}

// Middleware d'authentification principal
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      res.status(401).json({
        error: 'Token d\'authentification requis',
        code: 'MISSING_TOKEN'
      });
      return;
    }

    // Vérifier le token avec Supabase
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      console.warn('Invalid token attempt', { 
        error: error?.message,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      res.status(401).json({
        error: 'Token invalide ou expiré',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    // Vérifier que l'utilisateur existe dans notre base
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      console.warn('User not found in profiles', { 
        userId: user.id,
        error: profileError?.message 
      });
      
      res.status(401).json({
        error: 'Profil utilisateur non trouvé',
        code: 'PROFILE_NOT_FOUND'
      });
      return;
    }

    // Ajouter les informations utilisateur à la requête
    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email!,
      role: user.app_metadata?.role || 'user'
    };

    console.info('User authenticated', { 
      userId: user.id, 
      email: user.email,
      endpoint: req.originalUrl
    });

    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    res.status(500).json({
      error: 'Erreur d\'authentification',
      code: 'AUTH_ERROR'
    });
  }
};

// Middleware pour vérifier les rôles administrateur
export const adminMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authenticatedReq = req as AuthenticatedRequest;
  
  if (!authenticatedReq.user) {
    res.status(401).json({
      error: 'Authentification requise',
      code: 'NOT_AUTHENTICATED'
    });
    return;
  }

  if (authenticatedReq.user.role !== 'admin') {
    console.warn('Admin access denied', { 
      userId: authenticatedReq.user.id,
      role: authenticatedReq.user.role,
      endpoint: req.originalUrl
    });
    
    res.status(403).json({
      error: 'Accès administrateur requis',
      code: 'ADMIN_REQUIRED'
    });
    return;
  }

  next();
};

// Middleware optionnel (n'échoue pas si pas de token)
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      next();
      return;
    }

    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (!error && user) {
      (req as AuthenticatedRequest).user = {
        id: user.id,
        email: user.email!,
        role: user.app_metadata?.role || 'user'
      };
    }

    next();
  } catch (error) {
    // En mode optionnel, on continue même en cas d'erreur
    console.debug('Optional auth middleware error (ignored):', error);
    next();
  }
};

// Middleware pour vérifier la propriété d'une ressource
export const resourceOwnerMiddleware = (resourceIdParam: string = 'id', resourceTable: string) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const resourceId = req.params[resourceIdParam];

      if (!resourceId) {
        res.status(400).json({
          error: 'ID de ressource manquant',
          code: 'MISSING_RESOURCE_ID'
        });
        return;
      }

      // Vérifier que l'utilisateur est propriétaire de la ressource
      const { data, error } = await supabaseAdmin
        .from(resourceTable)
        .select('user_id')
        .eq('id', resourceId)
        .single();

      if (error || !data) {
        res.status(404).json({
          error: 'Ressource non trouvée',
          code: 'RESOURCE_NOT_FOUND'
        });
        return;
      }

      if (data.user_id !== authenticatedReq.user.id && authenticatedReq.user.role !== 'admin') {
        console.warn('Resource access denied', {
          userId: authenticatedReq.user.id,
          resourceId,
          resourceTable,
          ownerId: data.user_id
        });
        
        res.status(403).json({
          error: 'Accès non autorisé à cette ressource',
          code: 'RESOURCE_ACCESS_DENIED'
        });
        return;
      }

      next();
    } catch (error) {
      console.error('Resource owner middleware error:', error);
      res.status(500).json({
        error: 'Erreur de vérification de propriété',
        code: 'OWNERSHIP_CHECK_ERROR'
      });
    }
  };
};

// Middleware pour limiter l'accès par crédit
export const creditRequiredMiddleware = (requiredCredits: number) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      
      // Récupérer le solde de crédits de l'utilisateur
      const { data: profile, error } = await supabaseAdmin
        .from('profiles')
        .select('credits')
        .eq('id', authenticatedReq.user.id)
        .single();

      if (error || !profile) {
        res.status(500).json({
          error: 'Erreur lors de la vérification des crédits',
          code: 'CREDIT_CHECK_ERROR'
        });
        return;
      }

      if (profile.credits < requiredCredits) {
        res.status(402).json({
          error: 'Crédits insuffisants',
          code: 'INSUFFICIENT_CREDITS',
          required: requiredCredits,
          available: profile.credits
        });
        return;
      }

      next();
    } catch (error) {
      console.error('Credit middleware error:', error);
      res.status(500).json({
        error: 'Erreur de vérification des crédits',
        code: 'CREDIT_MIDDLEWARE_ERROR'
      });
    }
  };
};

// Fonction utilitaire pour extraire le token
function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  // Vérifier aussi dans les cookies si nécessaire
  const cookieToken = req.cookies?.auth_token;
  if (cookieToken) {
    return cookieToken;
  }
  
  return null;
}

// Middleware pour vérifier la signature des webhooks
export const webhookSignatureMiddleware = (secretKey: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const signature = req.headers['x-signature'] || req.headers['x-hub-signature-256'];
      const rawBody = JSON.stringify(req.body);

      if (!signature) {
        res.status(401).json({
          error: 'Signature manquante',
          code: 'MISSING_SIGNATURE'
        });
        return;
      }

      // Vérifier la signature (implémentation dépend du service)
      const crypto = require('crypto');
      const expectedSignature = crypto
        .createHmac('sha256', secretKey)
        .update(rawBody)
        .digest('hex');

      const receivedSignature = Array.isArray(signature) ? signature[0] : signature;
      const cleanSignature = receivedSignature.replace('sha256=', '');

      if (expectedSignature !== cleanSignature) {
        console.warn('Invalid webhook signature', { 
          expected: expectedSignature,
          received: cleanSignature
        });
        
        res.status(401).json({
          error: 'Signature invalide',
          code: 'INVALID_SIGNATURE'
        });
        return;
      }

      next();
    } catch (error) {
      console.error('Webhook signature verification error:', error);
      res.status(500).json({
        error: 'Erreur de vérification de signature',
        code: 'SIGNATURE_VERIFICATION_ERROR'
      });
    }
  };
};