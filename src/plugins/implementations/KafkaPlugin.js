const BasePlugin = require('../BasePlugin');

/**
 * KafkaPlugin - Kafka broker implementation
 * Requires: npm install kafkajs
 */
class KafkaPlugin extends BasePlugin {
  constructor(options = {}) {
    super('kafka', options);
    this.client = null;
    this.producer = null;
    this.brokers = options.brokers || ['localhost:9092'];
    this.clientId = options.clientId || 'outbox-kafka-client';
  }

  /**
   * Connect to Kafka broker
   */
  async connect() {
    try {
      const kafka = require('kafkajs').Kafka;
      
      this.client = new kafka({
        clientId: this.clientId,
        brokers: this.brokers,
        ...this.options.kafkaConfig,
      });

      this.producer = this.client.producer(
        this.options.producerConfig || {}
      );

      await this.producer.connect();
      this.isConnected = true;
      this.logger.info('Kafka connected');
    } catch (error) {
      this.logger.error(`Kafka connection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Disconnect from Kafka
   */
  async disconnect() {
    try {
      if (this.producer) {
        await this.producer.disconnect();
      }
      if (this.client) {
        this.client = null;
      }
      this.isConnected = false;
      this.logger.info('Kafka disconnected');
    } catch (error) {
      this.logger.error(`Kafka disconnection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Publish message to Kafka topic
   */
  async publish(topic, message, metadata = {}) {
    this.ensureConnected();

    try {
      const result = await this.producer.send({
        topic,
        messages: [
          {
            key: metadata.aggregateId || null,
            value: JSON.stringify({
              ...message,
              _metadata: metadata,
            }),
            headers: {
              'event-id': metadata.eventId || '',
              'aggregate-id': metadata.aggregateId || '',
              'timestamp': new Date().toISOString(),
            },
          },
        ],
      });

      this.logger.debug(`Message published to Kafka topic: ${topic}`);
      return result;
    } catch (error) {
      this.logger.error(`Kafka publish error: ${error.message}`);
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

      const admin = this.client.admin();
      await admin.connect();
      const cluster = await admin.describeCluster();
      await admin.disconnect();

      return {
        status: 'healthy',
        brokers: cluster.brokers.length,
        controller: cluster.controller,
      };
    } catch (error) {
      this.logger.error(`Kafka health check failed: ${error.message}`);
      return { status: 'unhealthy', error: error.message };
    }
  }
}

module.exports = KafkaPlugin;
