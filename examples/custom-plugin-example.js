/**
 * Custom Plugin Example
 * Demonstrates how to create a custom broker plugin
 */

const BasePlugin = require('../src/plugins/BasePlugin');

/**
 * CustomBrokerPlugin - Example of extending BasePlugin
 * You can create plugins for any message broker
 */
class CustomBrokerPlugin extends BasePlugin {
  constructor(options = {}) {
    super('custom-broker', options);
    this.endpoint = options.endpoint || 'http://localhost:8080';
  }

  async connect() {
    try {
      // Initialize connection to your custom broker
      console.log(`Connecting to custom broker at ${this.endpoint}`);
      this.isConnected = true;
      this.logger.info('Custom broker connected');
    } catch (error) {
      this.logger.error(`Connection failed: ${error.message}`);
      throw error;
    }
  }

  async disconnect() {
    try {
      console.log('Disconnecting from custom broker');
      this.isConnected = false;
      this.logger.info('Custom broker disconnected');
    } catch (error) {
      this.logger.error(`Disconnection failed: ${error.message}`);
      throw error;
    }
  }

  async publish(topic, message, metadata = {}) {
    this.ensureConnected();

    try {
      // Implement your custom publish logic
      const payload = {
        topic,
        message,
        metadata,
        timestamp: new Date().toISOString(),
      };

      // Example: Send to your custom broker
      console.log('Publishing to custom broker:', payload);

      // Simulate async operation
      await new Promise((resolve) => setTimeout(resolve, 100));

      this.logger.debug(`Message published: ${topic}`);
      return { success: true };
    } catch (error) {
      this.logger.error(`Publish failed: ${error.message}`);
      throw error;
    }
  }

  async healthCheck() {
    try {
      if (!this.isConnected) {
        return { status: 'disconnected' };
      }

      // Implement your health check logic
      return {
        status: 'healthy',
        endpoint: this.endpoint,
      };
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }
}

// === Usage Example ===
async function exampleUsage() {
  const {
    OutboxManager,
    OutboxPublisher,
    PluginRegistry,
  } = require('../src/index');

  const InMemoryRepository = require('../src/repositories/InMemoryRepository');

  // Initialize custom plugin
  const customPlugin = new CustomBrokerPlugin({
    endpoint: 'http://custom-broker:8080',
  });

  await customPlugin.connect();

  // Or use PluginRegistry
  const registry = new PluginRegistry();
  registry.register('my-custom-broker', customPlugin);

  // Create outbox manager
  const repository = new InMemoryRepository();
  const outboxManager = new OutboxManager(repository, customPlugin);
  const publisher = new OutboxPublisher(outboxManager);

  // Use publisher
  await publisher.publish('aggregate-1', 'MyEvent', {
    data: 'event payload',
  });

  console.log('✓ Custom broker plugin example complete');
}

module.exports = CustomBrokerPlugin;
