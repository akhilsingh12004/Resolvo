import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { errorHandler, notFoundHandler } from './middleware/error.js';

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
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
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

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
