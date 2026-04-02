/**
 * OutboxError - Custom error class for Outbox pattern
 */
class OutboxError extends Error {
  constructor(message, code = 'OUTBOX_ERROR', originalError = null) {
    super(message);
    this.name = 'OutboxError';
    this.code = code;
    this.originalError = originalError;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      originalError: this.originalError ? this.originalError.message : null,
    };
  }
}

module.exports = OutboxError;
