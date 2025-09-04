import { Server } from 'socket.io';
import { logger } from '@config/logger';

// Placeholder pour le service Socket.IO
export function initializeSocketIO(io: Server) {
  logger.info('Socket.IO initialized');
  
  io.on('connection', (socket) => {
    logger.info('User connected:', socket.id);
    
    socket.on('disconnect', () => {
      logger.info('User disconnected:', socket.id);
    });
  });
}