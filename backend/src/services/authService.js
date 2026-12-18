import crypto from 'node:crypto';
import { promisify } from 'node:util';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { AppError } from '../utils/error.js';
import { issueToken } from './tokenService.js';

const scrypt = promisify(crypto.scrypt);
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;
const keyLength = 64;
const currentScrypt = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const legacyScrypt = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const dummySalt = 'resolvo-unknown-account-scrypt-salt';

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, keyLength, currentScrypt);
  return `scrypt$1$${currentScrypt.N}$${currentScrypt.r}$${currentScrypt.p}$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return { valid: false, needsUpgrade: false };
  const parts = storedHash.split('$');
  let salt;
  let key;
  let options;
  let needsUpgrade = false;
  if (parts.length === 1 && parts[0].includes(':')) {
    [salt, key] = parts[0].split(':');
    options = legacyScrypt;
    needsUpgrade = true;
  } else if (parts.length === 7 && parts[0] === 'scrypt' && parts[1] === '1'
    && parts[2] === String(currentScrypt.N) && parts[3] === String(currentScrypt.r)
    && parts[4] === String(currentScrypt.p)) {
    [, , , , , salt, key] = parts;
  } else {
    return { valid: false, needsUpgrade: false };
  }
  if (!/^[a-f\d]{32}$/i.test(salt || '') || !/^[a-f\d]{128}$/i.test(key || '')) {
    return { valid: false, needsUpgrade: false };
  }
  const derived = await scrypt(password, salt, keyLength, options || currentScrypt);
  const expected = Buffer.from(key, 'hex');
  return {
    valid: expected.length === derived.length && crypto.timingSafeEqual(expected, derived),
    needsUpgrade,
  };
}

export async function register({ name, email, password }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanName || cleanName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new AppError('Enter a valid name and email address', 400, 'VALIDATION_ERROR');
  }
  if (typeof password !== 'string' || !passwordPattern.test(password || '')) {
    throw new AppError('Password must be 8–128 characters and include upper/lowercase letters, a number, and a symbol', 400, 'VALIDATION_ERROR');
  }
  const passwordHash = await hashPassword(password);
  if (await User.exists({ email: normalizedEmail })) {
    return null;
  }

  try {
    await User.create({
      name: cleanName,
      email: normalizedEmail,
      passwordHash,
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) return null;
    throw error;
  }
  return null;
}

export async function login({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  const candidate = typeof password === 'string' && password.length <= 128 ? password : '';
  if (!user) {
    await scrypt(candidate, dummySalt, keyLength, currentScrypt);
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }
  const result = await verifyPassword(candidate, user.passwordHash);
  if (!result.valid) throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  if (result.needsUpgrade) {
    user.passwordHash = await hashPassword(candidate);
    await user.save();
  }
  const expiresAt = new Date(Date.now() + 86400 * 1000);
  const session = await Session.create({ user: user._id, expiresAt });
  const token = issueToken({ ...user.toObject(), id: user.id, sessionId: session.id });
  return { user: publicUser(user), token };
}

export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

export async function revokeSession(sessionId) {
  await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllSessions(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}
