import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { config } from './config/env.js';
import { initScheduler } from './services/reminderScheduler.js';
import { User } from './models/User.js';
import { seedDatabase } from '../scripts/seed.js';

const startServer = async () => {
  try {
    await connectDB();

    // Auto-seed demo data if database is empty for seamless local exploration
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('[Server] Database is empty. Auto-seeding initial demo records...');
      await seedDatabase(true);
    }

    // Start background jobs scheduler
    initScheduler();

    const server = app.listen(config.port, () => {
      console.log(`===============================================`);
      console.log(`🚀 CareSync Backend API running on port ${config.port}`);
      console.log(`📡 Environment: ${config.nodeEnv}`);
      console.log(`🔗 API Base: http://localhost:${config.port}/api`);
      console.log(`===============================================`);
    });

    const shutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Gracefully shutting down...`);
      server.close(async () => {
        await disconnectDB();
        console.log('CareSync server closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('Failed to start CareSync server:', err);
    process.exit(1);
  }
};

startServer();
