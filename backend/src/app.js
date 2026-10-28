import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import medicationRoutes from './routes/medicationRoutes.js';
import scheduleRoutes from './routes/scheduleRoutes.js';
import doseRoutes from './routes/doseRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import caregiverRoutes from './routes/caregiverRoutes.js';
import adherenceRoutes from './routes/adherenceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

const app = express();

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, postman) or matching CLIENT_URL
      if (!origin || origin.startsWith('http://localhost') || origin === config.clientUrl) {
        callback(null, true);
      } else {
        callback(null, true); // Dev-friendly fallback
      }
    },
    credentials: true
  })
);

// Logging & Body parsing
if (config.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    app: 'CareSync Medication Tracker API',
    timestamp: new Date().toISOString()
  });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/medications', medicationRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/doses', doseRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/caregivers', caregiverRoutes);
app.use('/api/adherence', adherenceRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 handler for unknown routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' not found.`
  });
});

// Centralized error handling
app.use(errorHandler);

export default app;
