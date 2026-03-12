import app from './app';
import config from './config';
import logger from './config/logger';
import prisma from './config/database';
import { schedulerService } from './services/scheduler.service';

const startServer = async (): Promise<void> => {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('✓ Database connected successfully');

    // Start the meeting scheduler cron job
    schedulerService.start();
    logger.info('✓ Meeting scheduler started');

    // Start server
    app.listen(config.port, () => {
      logger.info(`✓ Server running on port ${config.port}`);
      logger.info(`✓ Environment: ${config.nodeEnv}`);
      logger.info(`✓ API: http://localhost:${config.port}/api`);
      logger.info(`✓ Recall region: ${config.recall.region}`);
      logger.info(`✓ Recall base URL: https://${config.recall.region}.recall.ai/api/v1`);
      logger.info(`✓ Webhook secret: ${config.recall.webhookSecret ? 'configured' : 'NOT SET'}`);
    });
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
