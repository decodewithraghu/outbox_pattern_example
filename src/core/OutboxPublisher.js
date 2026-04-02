const OutboxError = require('../utils/OutboxError');
const OutboxLogger = require('../utils/OutboxLogger');

/**
 * OutboxPublisher - Simplified publisher interface for applications
 * Wraps OutboxManager for easier use
 */
class OutboxPublisher {
  constructor(outboxManager) {
    if (!outboxManager) {
      throw new OutboxError('OutboxManager is required', 'INITIALIZATION_ERROR');
    }
    this.manager = outboxManager;
    this.logger = outboxManager.logger || new OutboxLogger();
  }

  /**
   * Publish event to outbox
   * @param {string} aggregateId - Aggregate identifier
   * @param {string} eventType - Type of event
   * @param {Object} payload - Event data
   * @param {Object} metadata - Optional metadata
   * @returns {Promise<Object>}
   */
  async publish(aggregateId, eventType, payload, metadata = {}) {
    return this.manager.recordEvent({
      aggregateId,
      eventType,
      payload,
      metadata: {
        source: 'outbox-publisher',
        timestamp: new Date().toISOString(),
        ...metadata,
      },
    });
  }

  /**
   * Publish multiple events atomically
   * @param {string} aggregateId - Aggregate identifier
   * @param {Array<Object>} events - Array of {eventType, payload, metadata?}
   * @returns {Promise<Array<Object>>}
   */
  async publishMultiple(aggregateId, events) {
    const formattedEvents = events.map((event) => ({
      aggregateId,
      eventType: event.eventType,
      payload: event.payload,
      metadata: {
        source: 'outbox-publisher',
        timestamp: new Date().toISOString(),
        ...event.metadata,
      },
    }));

    return this.manager.recordEvents(formattedEvents);
  }

  /**
   * Flush pending events immediately
   * @returns {Promise<Object>}
   */
  async flush() {
    return this.manager.publishPending();
  }

  /**
   * Get outbox health
   */
  async getHealth() {
    return this.manager.getHealth();
  }
}

module.exports = OutboxPublisher;
