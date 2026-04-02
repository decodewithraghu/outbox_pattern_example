const BasePlugin = require('../BasePlugin');

/**
 * RedisPlugin - Redis Streams implementation
 * Requires: npm install redis
 */
class RedisPlugin extends BasePlugin {
  constructor(options = {}) {
    super('redis', options);
    this.client = null;
    this.host = options.host || 'localhost';
    this.port = options.port || 6379;
    this.db = options.db || 0;
    this.password = options.password || null;
  }

  /**
   * Connect to Redis
   */
  async connect() {
    try {
      const redis = require('redis');

      this.client = redis.createClient({
        host: this.host,
        port: this.port,
        db: this.db,
        password: this.password,
        ...this.options.redisConfig,
      });

      // Handle connection events
      this.client.on('error', (err) => {
        this.logger.error(`Redis error: ${err.message}`);
      });

      this.client.on('connect', () => {
        this.logger.info('Redis connected');
      });

      await this.client.connect();
      this.isConnected = true;
    } catch (error) {
      this.logger.error(`Redis connection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect() {
    try {
      if (this.client) {
        await this.client.quit();
        this.client = null;
      }
      this.isConnected = false;
      this.logger.info('Redis disconnected');
    } catch (error) {
      this.logger.error(`Redis disconnection failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Publish message using Redis Streams
   */
  async publish(streamKey, message, metadata = {}) {
    this.ensureConnected();

    try {
      const streamEntry = {
        eventType: message.eventType || 'unknown',
        payload: JSON.stringify(message),
        eventId: metadata.eventId || '',
        aggregateId: metadata.aggregateId || '',
        timestamp: new Date().toISOString(),
        ...metadata,
      };

      // XADD key * field value [field value ...]
      const id = await this.client.xAdd(
        `events:${streamKey}`,
        '*',
        streamEntry
      );

      this.logger.debug(
        `Message published to Redis stream: ${streamKey} (${id})`
      );
      return { id, streamKey };
    } catch (error) {
      this.logger.error(`Redis publish error: ${error.message}`);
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

      const pong = await this.client.ping();
      return {
        status: pong === 'PONG' ? 'healthy' : 'unhealthy',
        host: this.host,
        port: this.port,
      };
    } catch (error) {
      this.logger.error(`Redis health check failed: ${error.message}`);
      return { status: 'unhealthy', error: error.message };
    }
  }
}

module.exports = RedisPlugin;
