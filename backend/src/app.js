import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { validateRequest } from './validators/request.js';
import { MongoRateLimitStore } from './middleware/MongoRateLimitStore.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import releaseRoutes from './routes/releaseRoutes.js';

export function createApp({
  isDatabaseConnected = () => mongoose.connection.readyState === 1,
  allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
} = {}) {
  const app = express();

  app.use(helmet({
    frameguard: { action: 'deny' },
    hsts: { maxAge: 31_536_000, includeSubDomains: true },
  }));
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '128kb' }));
  app.use(validateRequest);
  app.use('/api', rateLimit({
    windowMs: 60_000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      data: null,
      message: 'Too many requests. Please try again later.',
      error: 'RATE_LIMIT_EXCEEDED',
    },
  }));

  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    store: new MongoRateLimitStore('auth-ip'),
  });
  const loginAccountLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '<missing-email>',
    store: new MongoRateLimitStore('login-account'),
  });
  app.use(['/api/v1/auth/login', '/api/v1/auth/register'], authLimiter);
  app.use('/api/v1/auth/login', loginAccountLimiter);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/projects', projectRoutes);

  app.get('/api/health', (_req, res) => {
    const databaseConnected = isDatabaseConnected();

    res.status(databaseConnected ? 200 : 503).json({
      success: databaseConnected,
      data: {
        status: databaseConnected ? 'ok' : 'degraded',
        service: 'resolvo-backend',
        database: databaseConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
      message: databaseConnected ? 'Service is healthy' : 'Database unavailable',
      error: databaseConnected ? null : 'DATABASE_UNAVAILABLE',
    });
  });

  app.get('/api/v1/health', (_req, res) => {
    const databaseConnected = isDatabaseConnected();
    return res.status(databaseConnected ? 200 : 503).json({
      success: databaseConnected,
      data: {
        status: databaseConnected ? 'ok' : 'degraded',
        service: 'resolvo-backend',
        database: databaseConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
      message: databaseConnected ? 'Service is healthy' : 'Database unavailable',
      error: databaseConnected ? null : 'DATABASE_UNAVAILABLE',
    });
  });

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
