const BasePlugin = require('../BasePlugin');

/**
 * EventHubPlugin - Azure Event Hubs implementation
 * Requires: npm install @azure/event-hubs
 */
class EventHubPlugin extends BasePlugin {
  constructor(options = {}) {
    super('eventhub', options);
    this.client = null;
    this.producer = null;
    this.connectionString =
      options.connectionString ||
      process.env.EVENTHUB_CONNECTION_STRING;
    this.eventHubName = options.eventHubName || process.env.EVENTHUB_NAME;
  }

  /**
   * Connect to Event Hubs
   */
  async connect() {
    try {
      const {
        EventHubProducerClient,
      } = require('@azure/event-hubs');

      if (!this.connectionString || !this.eventHubName) {
        throw new Error(
          'connectionString and eventHubName are required'
        );
      }

      this.client = new EventHubProducerClient(
        this.connectionString,
        this.eventHubName
      );

      this.isConnected = true;
      this.logger.info('Event Hub connected');
    } catch (error) {
      this.logger.error(`Event Hub connection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Disconnect from Event Hubs
   */
  async disconnect() {
    try {
      if (this.client) {
        await this.client.close();
        this.client = null;
      }
      this.isConnected = false;
      this.logger.info('Event Hub disconnected');
    } catch (error) {
      this.logger.error(`Event Hub disconnection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Publish message to Event Hub
   */
  async publish(eventType, message, metadata = {}) {
    this.ensureConnected();

    try {
      const batch = await this.client.createBatch();

      const eventData = {
        body: JSON.stringify(message),
        properties: {
          eventType,
          eventId: metadata.eventId,
          aggregateId: metadata.aggregateId,
          timestamp: new Date().toISOString(),
          ...metadata,
        },
      };

      if (!batch.tryAdd(eventData)) {
        throw new Error('Event data is too large to fit in a single batch');
      }

      await this.client.sendBatch(batch);
      this.logger.debug(
        `Message published to Event Hub: ${eventType}`
      );
      return { success: true };
    } catch (error) {
      this.logger.error(`Event Hub publish error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      if (!this.isConnected) {
        return { status: 'disconnected' };
      }

      // Simple connectivity test
      const batch = await this.client.createBatch();
      const canCreate = batch !== null;

      return {
        status: canCreate ? 'healthy' : 'unhealthy',
        eventHub: this.eventHubName,
      };
    } catch (error) {
      this.logger.error(`Event Hub health check failed: ${error.message}`);
      return { status: 'unhealthy', error: error.message };
    }
  }
}

module.exports = EventHubPlugin;
