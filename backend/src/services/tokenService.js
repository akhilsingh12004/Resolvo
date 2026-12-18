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
  const payload = encode({
    sub: user.id,
    sid: user.sessionId,
    version: user.tokenVersion ?? 0,
    iat: now,
    exp: now + 86400,
  });
  const content = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getSecret()).update(content).digest('base64url');
  return `${content}.${signature}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string' || token.length > 4096) {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }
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

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url').toString());
    payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString());
  } catch {
    throw new AppError('Invalid token', 401, 'INVALID_TOKEN');
  }
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== 'HS256' || header.typ !== 'JWT'
    || typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub)
    || typeof payload.sid !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sid)
    || !Number.isSafeInteger(payload.version) || payload.version < 0
    || !Number.isSafeInteger(payload.iat) || payload.iat > now + 60
    || !Number.isSafeInteger(payload.exp) || payload.exp <= now
    || payload.exp <= payload.iat || payload.exp - payload.iat > 86400) {
    throw new AppError('Expired or invalid token', 401, 'INVALID_TOKEN');
  }
  return { id: payload.sub, sessionId: payload.sid, version: payload.version };
}
