/**
 * Application error class.
 */
export class AppError extends Error {
  constructor(message, statusCode, code = 'APPLICATION_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Create an AppError instance.
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @returns {AppError}
 */
export function createAppError(message, statusCode) {
  return new AppError(message, statusCode);
}

export default AppError;
