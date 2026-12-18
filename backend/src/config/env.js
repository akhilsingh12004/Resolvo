import dotenv from 'dotenv';

dotenv.config();

export function validateEnv() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error('Missing required environment variable: MONGODB_URI');
  }
  if (!/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new Error('MONGODB_URI must be a MongoDB connection URI');
  }

  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.includes('replace-with')) {
    throw new Error('JWT_SECRET must be a unique secret of at least 32 characters');
  }

  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.length === 0 || corsOrigins.includes('*')) {
    throw new Error('CORS_ORIGINS must contain one or more explicit origins');
  }

  return {
    mongoUri,
    jwtSecret,
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigins,
  };
}

export const config = validateEnv();

export default config;
