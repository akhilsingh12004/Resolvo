import { AppError } from '../utils/error.js';

export function errorHandler(err, req, res, _next) {
  if (!(err instanceof AppError)) console.error(req.method, err.name, err.code || err.type || 'Request failed');

  const statusCode = err instanceof AppError
    ? err.statusCode
    : err.status === 413 ? 413 : err.name === 'VersionError' ? 409
    : err.status === 400 || err.name === 'ValidationError' || err.name === 'CastError'
      ? 400
      : err.code === 11000
        ? 409
        : 500;
  const message = err.type === 'entity.parse.failed'
    ? 'Invalid JSON payload'
    : err instanceof AppError ? err.message
    : statusCode === 413 ? 'Request too large'
    : statusCode === 409 ? 'Duplicate record or concurrent edit. Refresh and retry.'
    : statusCode === 400 ? 'Invalid field value or identifier'
    : 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    data: null,
    message,
    error: err instanceof AppError
      ? err.code
      : err.type === 'entity.parse.failed'
        ? 'VALIDATION_ERROR'
        : statusCode === 413 ? 'PAYLOAD_TOO_LARGE'
        : statusCode === 400
        ? 'INVALID_REQUEST'
        : statusCode === 409
          ? 'DUPLICATE_RESOURCE'
          : 'INTERNAL_SERVER_ERROR',
  });
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
}
