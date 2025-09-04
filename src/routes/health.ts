import { Router, Request, Response } from 'express';
import { testDatabaseConnection } from '@config/database';
import { logger } from '@config/logger';
import { asyncHandler } from '@middleware/errorHandler';

const router = Router();

// Interface pour le statut de santé
interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  uptime: number;
  version: string;
  environment: string;
  services: {
    database: {
      status: 'connected' | 'disconnected';
      responseTime?: number;
    };
    redis?: {
      status: 'connected' | 'disconnected';
      responseTime?: number;
    };
  };
  system: {
    memory: {
      used: number;
      total: number;
      percentage: number;
    };
    cpu: {
      usage: number;
    };
  };
}

// Health check simple
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    message: 'TROC API is running'
  });
}));

// Health check détaillé
router.get('/detailed', asyncHandler(async (req: Request, res: Response) => {
  const startTime = Date.now();
  
  // Test de la base de données
  const dbStartTime = Date.now();
  const dbHealthy = await testDatabaseConnection();
  const dbResponseTime = Date.now() - dbStartTime;

  // Informations système
  const memoryUsage = process.memoryUsage();
  const totalMemory = memoryUsage.heapTotal + memoryUsage.external;
  const usedMemory = memoryUsage.heapUsed;

  const healthStatus: HealthStatus = {
    status: dbHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: {
        status: dbHealthy ? 'connected' : 'disconnected',
        responseTime: dbResponseTime
      }
    },
    system: {
      memory: {
        used: Math.round(usedMemory / 1024 / 1024), // MB
        total: Math.round(totalMemory / 1024 / 1024), // MB
        percentage: Math.round((usedMemory / totalMemory) * 100)
      },
      cpu: {
        usage: Math.round(process.cpuUsage().user / 1000000) // Convert to percentage
      }
    }
  };

  const statusCode = healthStatus.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(healthStatus);
}));

// Liveness probe (pour Kubernetes)
router.get('/live', asyncHandler(async (req: Request, res: Response) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString()
  });
}));

// Readiness probe (pour Kubernetes)
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  try {
    // Vérifier que tous les services critiques sont disponibles
    const dbHealthy = await testDatabaseConnection();
    
    if (!dbHealthy) {
      return res.status(503).json({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        reason: 'Database not available'
      });
    }

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Readiness check failed:', error);
    res.status(503).json({
      status: 'not ready',
      timestamp: new Date().toISOString(),
      reason: 'Service check failed'
    });
  }
}));

// Endpoint de monitoring
router.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const metrics = {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    environment: process.env.NODE_ENV,
    nodeVersion: process.version,
    platform: process.platform,
    pid: process.pid
  };

  res.json(metrics);
}));

export default router;