import crypto from 'node:crypto';
import { AppError } from '../utils/error.js';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

export function issueToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ sub: user.id, version: user.tokenVersion ?? 0, iat: now, exp: now + 86400 });
  const content = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getSecret()).update(content).digest('base64url');
  return `${content}.${signature}`;
}

export function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AppError('Invalid token', 401, 'INVALID_TOKEN');

  const [headerPart, payloadPart, signature] = parts;
  const expected = crypto.createHmac('sha256', getSecret())
    .update(`${headerPart}.${payloadPart}`)
    .digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }

  const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString());
  const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString());
  if (header.alg !== 'HS256' || typeof payload.sub !== 'string'
    || !Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000) {
    throw new AppError('Expired or invalid token', 401, 'INVALID_TOKEN');
  }
  return { id: payload.sub, version: payload.version ?? 0 };
}
