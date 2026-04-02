const OutboxError = require('../utils/OutboxError');
const OutboxLogger = require('../utils/OutboxLogger');

/**
 * PluginRegistry - Central registry for broker plugins
 * Manages plugin lifecycle and provides plugin resolution
 */
class PluginRegistry {
  constructor() {
    this.plugins = new Map();
    this.logger = new OutboxLogger();
  }

  /**
   * Register a plugin
   * @param {string} name - Plugin name/identifier
   * @param {Object} plugin - Plugin instance
   */
  register(name, plugin) {
    if (!name || typeof name !== 'string') {
      throw new OutboxError('Plugin name must be a string', 'INVALID_PLUGIN_NAME');
    }

    if (!plugin || typeof plugin.publish !== 'function') {
      throw new OutboxError(
        'Plugin must implement publish method',
        'INVALID_PLUGIN'
      );
    }

    this.plugins.set(name, plugin);
    this.logger.info(`Plugin registered: ${name}`);
  }

  /**
   * Get a plugin
   * @param {string} name - Plugin name
   * @returns {Object} Plugin instance
   */
  get(name) {
    if (!this.plugins.has(name)) {
      throw new OutboxError(
        `Plugin not found: ${name}`,
        'PLUGIN_NOT_FOUND'
      );
    }
    return this.plugins.get(name);
  }

  /**
   * Check if plugin exists
   */
  has(name) {
    return this.plugins.has(name);
  }

  /**
   * Unregister a plugin
   */
  unregister(name) {
    if (this.plugins.has(name)) {
      this.plugins.delete(name);
      this.logger.info(`Plugin unregistered: ${name}`);
    }
  }

  /**
   * Get all registered plugins
   */
  getAll() {
    return Array.from(this.plugins.keys());
  }

  /**
   * Clear all plugins
   */
  clear() {
    this.plugins.clear();
    this.logger.info('All plugins cleared');
  }
}

module.exports = PluginRegistry;
