/**
 * OutboxLogger - Logging utility for Outbox pattern
 */
class OutboxLogger {
  constructor(options = {}) {
    this.level = options.level || 'info';
    this.prefix = options.prefix || '[OUTBOX]';
  }

  info(message, data = {}) {
    console.log(`${this.prefix} INFO: ${message}`, data);
  }

  debug(message, data = {}) {
    if (this.level === 'debug') {
      console.log(`${this.prefix} DEBUG: ${message}`, data);
    }
  }

  warn(message, data = {}) {
    console.warn(`${this.prefix} WARN: ${message}`, data);
  }

  error(message, data = {}) {
    console.error(`${this.prefix} ERROR: ${message}`, data);
  }
}

module.exports = OutboxLogger;
