import mongoose from 'mongoose';
import { config } from './env.js';

let memoryServer = null;

export const connectDB = async () => {
  try {
    if (process.env.USE_MEMORY_DB === 'true' || process.env.NODE_ENV === 'test') {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create({
        instance: {
          launchTimeout: 60000,
        },
      });
      const memoryUri = memoryServer.getUri();
      console.log(`[Database] Connecting to in-memory MongoDB: ${memoryUri}`);
      await mongoose.connect(memoryUri);
      return;
    }

    // Try standard configured URI
    console.log(`[Database] Connecting to MongoDB: ${config.mongodbUri.replace(/:[^:]*@/, ':****@')}`);
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('[Database] MongoDB Connected Successfully.');
  } catch (err) {
    console.warn(`[Database] Warning: Could not connect to primary MongoDB (${err.message}).`);
    
    // In development, automatically fallback to MongoMemoryServer for zero-friction setup
    if (config.nodeEnv !== 'production') {
      try {
        console.log('[Database] Starting in-memory MongoDB fallback server...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create({
          instance: {
            launchTimeout: 60000,
          },
        });
        const fallbackUri = memoryServer.getUri();
        await mongoose.connect(fallbackUri);
        console.log(`[Database] Connected to in-memory MongoDB fallback at ${fallbackUri}`);
        return;
      } catch (memErr) {
        console.error('[Database] Failed to start in-memory fallback:', memErr);
      }
    }
    
    console.error('[Database] MongoDB connection error:', err);
    throw err;
  }
};

export const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    if (memoryServer) {
      await memoryServer.stop();
    }
  } catch (err) {
    console.error('[Database] Error disconnecting DB:', err);
  }
};
