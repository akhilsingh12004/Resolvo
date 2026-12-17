import { AppError } from '../utils/error.js';

export function errorHandler(err, req, res, _next) {
  console.error(`[${req.method}] ${req.path}:`, err.message);

  const statusCode = err instanceof AppError
    ? err.statusCode
    : err.status === 400
      ? 400
      : 500;
  const message = err.type === 'entity.parse.failed'
    ? 'Invalid JSON payload'
    : statusCode < 500
      ? err.message
      : 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    data: null,
    message,
    error: err instanceof AppError
      ? err.code
      : statusCode === 400
        ? 'INVALID_REQUEST'
        : 'INTERNAL_SERVER_ERROR',
  });
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
}
