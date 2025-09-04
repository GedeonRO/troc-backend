import { Request, Response, NextFunction } from 'express';


// Interface pour les erreurs personnalisées
export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;

  constructor(message: string, statusCode: number = 500, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Erreurs spécifiques
export class ValidationError extends AppError {
  constructor(message: string, field?: string) {
    super(message, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized access') {
    super(message, 401, 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Access forbidden') {
    super(message, 403, 'FORBIDDEN');
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict') {
    super(message, 409, 'CONFLICT');
    this.name = 'ConflictError';
  }
}

export class PaymentRequiredError extends AppError {
  constructor(message: string = 'Payment required') {
    super(message, 402, 'PAYMENT_REQUIRED');
    this.name = 'PaymentRequiredError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
    this.name = 'RateLimitError';
  }
}

// Middleware de gestion d'erreurs global
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  let details: any = undefined;

  // Log de l'erreur
  console.error('Error caught by global handler:', {
    error: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    user: (req as any).user?.id
  });

  // Gestion des erreurs personnalisées
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code || 'APP_ERROR';
  }
  
  // Gestion des erreurs de validation express-validator
  else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation error';
    code = 'VALIDATION_ERROR';
    details = error.message;
  }
  
  // Gestion des erreurs Supabase
  else if (error.message?.includes('JWT')) {
    statusCode = 401;
    message = 'Invalid or expired token';
    code = 'INVALID_TOKEN';
  }
  
  // Gestion des erreurs PostgreSQL
  else if (error.message?.includes('duplicate key value')) {
    statusCode = 409;
    message = 'Resource already exists';
    code = 'DUPLICATE_RESOURCE';
  }
  
  else if (error.message?.includes('foreign key constraint')) {
    statusCode = 400;
    message = 'Invalid reference to related resource';
    code = 'INVALID_REFERENCE';
  }
  
  // Erreurs de syntaxe JSON
  else if (error instanceof SyntaxError && 'body' in error) {
    statusCode = 400;
    message = 'Invalid JSON format';
    code = 'INVALID_JSON';
  }
  
  // Erreurs de type multer (upload)
  else if (error.name === 'MulterError') {
    statusCode = 400;
    message = getMulterErrorMessage(error);
    code = 'UPLOAD_ERROR';
  }
  
  // Erreurs de connexion réseau
  else if (error.name === 'ECONNREFUSED' || error.name === 'ENOTFOUND') {
    statusCode = 503;
    message = 'External service unavailable';
    code = 'SERVICE_UNAVAILABLE';
  }
  
  // Erreurs de timeout
  else if (error.name === 'ETIMEDOUT') {
    statusCode = 408;
    message = 'Request timeout';
    code = 'TIMEOUT';
  }

  // Préparer la réponse d'erreur
  const errorResponse: any = {
    error: message,
    code,
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method
  };

  // Ajouter les détails en mode développement
  if (process.env.NODE_ENV === 'development') {
    errorResponse.details = details || error.message;
    errorResponse.stack = error.stack;
  }

  // Ajouter des détails spécifiques si disponibles
  if (details) {
    errorResponse.details = details;
  }

  // Log supplémentaire pour les erreurs critiques
  if (statusCode >= 500) {
    console.error('Critical error occurred:', {
      error: error.message,
      stack: error.stack,
      user: (req as any).user?.id,
      requestId: req.headers['x-request-id']
    });

    // En production, notifier les services de monitoring
    if (process.env.NODE_ENV === 'production') {
      // Intégration Sentry, DataDog, etc.
      // notifyErrorMonitoring(error, req);
    }
  }

  res.status(statusCode).json(errorResponse);
};

// Middleware pour les routes non trouvées
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const error = new NotFoundError(`Route ${req.originalUrl} not found`);
  next(error);
};

// Middleware pour capturer les erreurs async
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Fonction utilitaire pour les erreurs Multer
function getMulterErrorMessage(error: any): string {
  switch (error.code) {
    case 'LIMIT_FILE_SIZE':
      return 'File size too large';
    case 'LIMIT_FILE_COUNT':
      return 'Too many files uploaded';
    case 'LIMIT_FIELD_KEY':
      return 'Field name too long';
    case 'LIMIT_FIELD_VALUE':
      return 'Field value too long';
    case 'LIMIT_FIELD_COUNT':
      return 'Too many fields';
    case 'LIMIT_UNEXPECTED_FILE':
      return 'Unexpected file field';
    default:
      return 'File upload error';
  }
}

// Fonction utilitaire pour créer des erreurs de validation
export const createValidationError = (field: string, message: string) => {
  return new ValidationError(`${field}: ${message}`);
};

// Fonction utilitaire pour les réponses de succès standardisées
export const successResponse = (
  res: Response,
  data: any = null,
  message: string = 'Success',
  statusCode: number = 200,
  meta?: any
) => {
  const response: any = {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };

  if (meta) {
    response.meta = meta;
  }

  res.status(statusCode).json(response);
};

// Fonction utilitaire pour les réponses paginées
export const paginatedResponse = (
  res: Response,
  data: any[],
  total: number,
  page: number,
  limit: number,
  message: string = 'Success'
) => {
  const totalPages = Math.ceil(total / limit);
  
  successResponse(res, data, message, 200, {
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1
    }
  });
};