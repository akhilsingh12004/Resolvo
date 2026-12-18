import { AppError } from '../utils/error.js';

// The API accepts flat fields, a string list of modules and one nested QA object.
export function validateRequest(req, _res, next) {
  const invalid = () => new AppError('Invalid request fields', 400, 'VALIDATION_ERROR');
  req.body ??= {};
  if (typeof req.body !== 'object' || Array.isArray(req.body)) return next(invalid());
  for (const [name, value] of Object.entries(req.body)) {
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(name)) return next(invalid());
    if (name === 'modules') {
      if (!Array.isArray(value) || value.length > 30 ||
        value.some(item => typeof item !== 'string' || !item.trim() || item.length > 80)) return next(invalid());
    } else if (name === 'verification') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return next(invalid());
      for (const [field, check] of Object.entries(value)) {
        if (field === 'comment' ? typeof check !== 'string' : typeof check !== 'boolean') return next(invalid());
      }
    } else if (name !== 'ciPassed' && name !== 'coverage' && typeof value !== 'string'
      && !(value === null && ['assignee', 'release', 'targetDate'].includes(name))) {
      return next(invalid());
    }
  }
  return next();
}
