const OutboxError = require('../utils/OutboxError');
const OutboxLogger = require('../utils/OutboxLogger');

/**
 * BasePlugin - Abstract base class for broker plugins
 * Defines interface that all plugins must implement
 */
class BasePlugin {
  constructor(name, options = {}) {
    if (new.target === BasePlugin) {
      throw new OutboxError(
        'BasePlugin cannot be instantiated directly',
        'ABSTRACT_CLASS'
      );
    }

    this.name = name;
    this.options = options;
    this.logger = options.logger || new OutboxLogger();
    this.isConnected = false;
  }

  /**
   * Connect to broker
   * Must be implemented by subclasses
   */
  async connect() {
    throw new OutboxError(
      'connect() must be implemented by plugin',
      'NOT_IMPLEMENTED'
    );
  }

  /**
   * Disconnect from broker
   * Must be implemented by subclasses
   */
  async disconnect() {
    throw new OutboxError(
      'disconnect() must be implemented by plugin',
      'NOT_IMPLEMENTED'
    );
  }

  /**
   * Publish message to broker
   * Must be implemented by subclasses
   * @param {string} topic - Topic/queue name
   * @param {Object} message - Message data
   * @param {Object} metadata - Optional metadata
   */
  async publish(topic, message, metadata = {}) {
    throw new OutboxError(
      'publish() must be implemented by plugin',
      'NOT_IMPLEMENTED'
    );
  }

  /**
   * Health check
   * Must be implemented by subclasses
   */
  async healthCheck() {
    throw new OutboxError(
      'healthCheck() must be implemented by plugin',
      'NOT_IMPLEMENTED'
    );
  }

  /**
   * Validate connection
   */
  ensureConnected() {
    if (!this.isConnected) {
      throw new OutboxError(
        'Plugin not connected',
        'NOT_CONNECTED'
      );
    }
  }
}

module.exports = BasePlugin;
