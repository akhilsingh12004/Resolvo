import crypto from 'node:crypto';
import { promisify } from 'node:util';
import User from '../models/User.js';
import { AppError } from '../utils/error.js';
import { issueToken } from './tokenService.js';

const scrypt = promisify(crypto.scrypt);
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = await scrypt(password, salt, 64);
  const expected = Buffer.from(key, 'hex');
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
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
  if (await User.exists({ email: normalizedEmail })) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const user = await User.create({
    name: cleanName,
    email: normalizedEmail,
    passwordHash: await hashPassword(password),
  });
  return { user: publicUser(user), token: issueToken(user) };
}

export async function login({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  const valid = user && typeof password === 'string' && password.length <= 128 && await verifyPassword(password || '', user.passwordHash);
  if (!valid) throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  return { user: publicUser(user), token: issueToken(user) };
}

export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}
