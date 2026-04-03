import app from './app';
import config from './config';
import logger from './config/logger';
import prisma from './config/database';
import { schedulerService } from './services/scheduler.service';
import type { AddressInfo } from 'net';

const MAX_PORT_RETRIES = 10;

const listenWithFallback = (startPort: number, attempts = 0): Promise<number> => {
  return new Promise((resolve, reject) => {
    const port = startPort + attempts;
    const server = app.listen(port);

    server.once('listening', () => {
      const address = server.address() as AddressInfo | null;
      resolve(address?.port ?? port);
    });

    server.once('error', (error: NodeJS.ErrnoException) => {
      server.close();

      if (error.code === 'EADDRINUSE' && attempts < MAX_PORT_RETRIES) {
        logger.warn(`Port ${port} is already in use. Retrying on ${port + 1}...`);
        resolve(listenWithFallback(startPort, attempts + 1));
        return;
      }

      reject(error);
    });
  });
};

const startServer = async (): Promise<void> => {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('✓ Database connected successfully');

    // Start the meeting scheduler cron job
    schedulerService.start();
    logger.info('✓ Meeting scheduler started');

    // Start server
    const activePort = await listenWithFallback(config.port);
    logger.info(`✓ Server running on port ${activePort}`);
    logger.info(`✓ Environment: ${config.nodeEnv}`);
    logger.info(`✓ API: http://localhost:${activePort}/api`);
    logger.info(`✓ Recall region: ${config.recall.region}`);
    logger.info(`✓ Recall base URL: https://${config.recall.region}.recall.ai/api/v1`);
    logger.info(`✓ Webhook secret: ${config.recall.webhookSecret ? 'configured' : 'NOT SET'}`);
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  schedulerService.stop();
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  schedulerService.stop();
  await prisma.$disconnect();
  process.exit(0);
});

startServer();
