const { v4: uuidv4 } = require('uuid');
const OutboxSerializer = require('../utils/OutboxSerializer');
const OutboxError = require('../utils/OutboxError');
const OutboxLogger = require('../utils/OutboxLogger');

/**
 * OutboxManager - Core manager for outbox pattern
 * Responsible for storing events and managing their lifecycle
 */
class OutboxManager {
  constructor(repository, brokerPlugin, options = {}) {
    if (!repository) {
      throw new OutboxError('Repository is required', 'INITIALIZATION_ERROR');
    }
    if (!brokerPlugin) {
      throw new OutboxError('Broker plugin is required', 'INITIALIZATION_ERROR');
    }

    this.repository = repository;
    this.plugin = brokerPlugin;
    this.logger = options.logger || new OutboxLogger();
    this.serializer = options.serializer || new OutboxSerializer();
    this.options = {
      maxRetries: options.maxRetries || 3,
      retryDelayMs: options.retryDelayMs || 5000,
      batchSize: options.batchSize || 100,
      ...options,
    };
  }

  /**
   * Record an event in the outbox
   * @param {Object} event - Event data
   * @param {string} event.aggregateId - Aggregate identifier
   * @param {string} event.eventType - Type of event
   * @param {Object} event.payload - Event payload
   * @param {Object} event.metadata - Optional metadata
   * @returns {Promise<Object>} Recorded event
   */
  async recordEvent(event) {
    try {
      const outboxEntry = {
        id: event.id || uuidv4(),
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: this.serializer.serialize(event.payload),
        metadata: event.metadata || {},
        status: 'pending',
        retries: 0,
        createdAt: new Date(),
        publishedAt: null,
        error: null,
      };

      const saved = await this.repository.save(outboxEntry);
      this.logger.info(`Event recorded: ${saved.id}`);
      return saved;
    } catch (error) {
      this.logger.error(`Failed to record event: ${error.message}`);
      throw new OutboxError(
        `Failed to record event: ${error.message}`,
        'RECORD_ERROR',
        error
      );
    }
  }

  /**
   * Record multiple events in the outbox
   * @param {Array<Object>} events - Array of events
   * @returns {Promise<Array<Object>>} Recorded events
   */
  async recordEvents(events) {
    try {
      const outboxEntries = events.map((event) => ({
        id: event.id || uuidv4(),
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: this.serializer.serialize(event.payload),
        metadata: event.metadata || {},
        status: 'pending',
        retries: 0,
        createdAt: new Date(),
        publishedAt: null,
        error: null,
      }));

      const saved = await this.repository.saveMany(outboxEntries);
      this.logger.info(`${saved.length} events recorded`);
      return saved;
    } catch (error) {
      this.logger.error(`Failed to record events: ${error.message}`);
      throw new OutboxError(
        `Failed to record events: ${error.message}`,
        'RECORD_BATCH_ERROR',
        error
      );
    }
  }

  /**
   * Publish pending events
   * @param {Object} options - Publishing options
   * @returns {Promise<Object>} Publication result
   */
  async publishPending(options = {}) {
    try {
      const batchSize = options.batchSize || this.options.batchSize;
      const limit = options.limit || null;

      let pendingEvents = await this.repository.findPending(batchSize);

      if (limit) {
        pendingEvents = pendingEvents.slice(0, limit);
      }

      if (pendingEvents.length === 0) {
        this.logger.debug('No pending events to publish');
        return { published: 0, failed: 0 };
      }

      const results = await Promise.allSettled(
        pendingEvents.map((event) => this._publishEvent(event))
      );

      const published = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.filter((r) => r.status === 'rejected').length;

      this.logger.info(
        `Published batch: ${published} successful, ${failed} failed`
      );

      return { published, failed, events: pendingEvents };
    } catch (error) {
      this.logger.error(`Error during batch publish: ${error.message}`);
      throw new OutboxError(
        `Error during batch publish: ${error.message}`,
        'PUBLISH_BATCH_ERROR',
        error
      );
    }
  }

  /**
   * Publish a single event
   * @private
   */
  async _publishEvent(event) {
    try {
      // Publish to broker
      const publishResult = await this.plugin.publish(
        event.eventType,
        this.serializer.deserialize(event.payload),
        {
          eventId: event.id,
          aggregateId: event.aggregateId,
          ...event.metadata,
        }
      );

      // Update status
      await this.repository.update(event.id, {
        status: 'published',
        publishedAt: new Date(),
      });

      this.logger.info(`Event published: ${event.id}`);
      return publishResult;
    } catch (error) {
      return await this._handlePublishError(event, error);
    }
  }

  /**
   * Handle publishing errors with retry logic
   * @private
   */
  async _handlePublishError(event, error) {
    const retries = (event.retries || 0) + 1;

    if (retries <= this.options.maxRetries) {
      await this.repository.update(event.id, {
        retries,
        error: error.message,
        status: 'pending',
      });
      this.logger.warn(
        `Event ${event.id} failed. Retry ${retries}/${this.options.maxRetries}`
      );
      throw error;
    } else {
      await this.repository.update(event.id, {
        status: 'failed',
        error: error.message,
        retries,
      });
      this.logger.error(
        `Event ${event.id} failed permanently after ${retries} retries`
      );
      throw error;
    }
  }

  /**
   * Get event by ID
   */
  async getEvent(id) {
    return await this.repository.findById(id);
  }

  /**
   * Get events by aggregate ID
   */
  async getEventsByAggregate(aggregateId) {
    return await this.repository.findByAggregateId(aggregateId);
  }

  /**
   * Get failed events
   */
  async getFailedEvents(limit = 100) {
    return await this.repository.findFailed(limit);
  }

  /**
   * Manually retry failed event
   */
  async retryEvent(eventId) {
    const event = await this.repository.findById(eventId);
    if (!event) {
      throw new OutboxError('Event not found', 'NOT_FOUND');
    }

    await this.repository.update(eventId, {
      status: 'pending',
      retries: 0,
      error: null,
    });

    this.logger.info(`Event ${eventId} reset for retry`);
  }

  /**
   * Archive published events
   */
  async archivePublished(olderThanDays = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const archived = await this.repository.updateMany(
      {
        status: 'published',
        publishedAt: { $lt: cutoffDate },
      },
      { status: 'archived' }
    );

    this.logger.info(`Archived ${archived} old events`);
    return archived;
  }

  /**
   * Get health status
   */
  async getHealth() {
    try {
      const failedCount = await this.repository.countFailed();
      const pendingCount = await this.repository.countPending();

      return {
        status: 'healthy',
        failedCount,
        pendingCount,
        brokerPlugin: this.plugin.name,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
      };
    }
  }
}

module.exports = OutboxManager;
